import { DateTime } from "luxon";
import { logger } from "../config/logger.js";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { MAX_MESSAGE_ATTEMPTS, MESSAGE_LOCK_MINUTES, MESSAGE_RETRY_MINUTES, QUIET_HOURS } from "../constants/messages.js";
import { ContactBlock } from "../models/contact-block.model.js";
import { MessageLog } from "../models/message-log.model.js";
import { Notification } from "../models/notification.model.js";
import { Reminder } from "../models/reminder.model.js";
import { translate } from "../utils/i18n.js";
import { getClinicInfo } from "./clinic-info.service.js";
import { renderEmail } from "./email-layout.js";
import { emailProviderService } from "./email-provider.service.js";
import { notificationTemplateService, fillTemplate } from "./notification-template.service.js";
import { smsProviderService } from "./sms-provider.service.js";
import { whatsappProviderService } from "./whatsapp-provider.service.js";

/*
 * The queue for email, SMS and WhatsApp. Rows live in message_logs, so the
 * queue and the delivery history are one table and survive a restart.
 *
 *   enqueue()     writes the finished text with status "queued"
 *   processDue()  the worker: claims due rows one by one and sends them
 *
 * Failed messages are tried three times. If an email still fails, the same
 * message goes out by SMS. Nothing is sent in quiet hours except codes.
 */

const providers = { email: emailProviderService, sms: smsProviderService, whatsapp: whatsappProviderService };

/** If `moment` is in quiet hours, the time they end; else null. */
export function quietUntil(moment = DateTime.now()) {
  const local = moment.setZone(CLINIC_TIMEZONE);
  const clock = local.toFormat("HH:mm");
  if (clock < QUIET_HOURS.start && clock >= QUIET_HOURS.end) return null;
  const [hour, minute] = QUIET_HOURS.end.split(":").map(Number);
  const end = local.set({ hour, minute, second: 0, millisecond: 0 });
  return clock >= QUIET_HOURS.start ? end.plus({ days: 1 }) : end;
}

/** Keeps the delivery lists on the notification and the reminder in step. */
async function syncLinked(log) {
  const status = log.status === "sending" ? "queued" : log.status === "not_sent" ? "cancelled" : log.status;
  const set = { status, failureReason: log.error || "" };
  const jobs = [];
  if (log.notificationRef) {
    jobs.push(
      Notification.updateOne(
        { _id: log.notificationRef, "deliveries.channel": log.channel },
        { $set: { "deliveries.$.status": status, "deliveries.$.failureReason": set.failureReason, "deliveries.$.deliveredAt": log.deliveredAt || log.sentAt, "deliveries.$.attempts": log.attempts, "deliveries.$.providerMessageId": log.providerMessageId } },
      ),
    );
  }
  if (log.reminderRef) {
    jobs.push(
      Reminder.updateOne(
        { _id: log.reminderRef },
        { $set: { "deliveries.$[item].status": status, "deliveries.$[item].failureReason": set.failureReason } },
        { arrayFilters: [{ "item.messageId": String(log._id) }] },
      ),
    );
  }
  await Promise.all(jobs).catch((error) => logger.warn({ message: error.message }, "Could not update linked delivery status"));
}

async function finish(log, patch) {
  const updated = await MessageLog.findByIdAndUpdate(log._id, { $set: { lockedUntil: null, ...patch } }, { returnDocument: "after" }).lean();
  await syncLinked(updated);
  return updated;
}

/** An email that can't be delivered goes out as an SMS instead. */
async function fallBackToSms(log) {
  if (log.channel !== "email" || !log.fallbackPhone) return null;
  return messageQueueService.enqueue({
    channel: "sms",
    code: log.templateCode,
    raw: log.templateCode ? null : { subject: log.subject, body: log.body },
    variables: log.variables,
    language: log.language,
    address: log.fallbackPhone,
    recipientName: log.recipientName,
    patientRef: log.patientRef,
    userRef: log.userRef,
    category: log.category,
    buttonUrl: log.buttonUrl,
    optOutUrl: log.optOutUrl,
    expiresAt: log.expiresAt,
    reminderRef: log.reminderRef,
    campaignRef: log.campaignRef,
    fallbackOf: log._id,
    dedupeKey: `fallback:${log._id}`,
  });
}

async function transmit(log) {
  if (log.channel === "email") {
    const clinic = await getClinicInfo();
    const { html, text } = renderEmail({
      language: log.language,
      subject: log.subject,
      greetingName: log.templateCode === "otp" ? "" : log.recipientName,
      body: log.body,
      buttonLabel: log.buttonLabel,
      buttonUrl: log.buttonUrl,
      optOutUrl: log.optOutUrl,
      clinic,
    });
    const headers = log.optOutUrl ? { "List-Unsubscribe": `<${log.optOutUrl}>` } : {};
    return emailProviderService.send({ to: log.address, subject: log.subject, html, text, headers, fromName: clinic.name });
  }
  const variables = { ...log.variables, link: log.buttonUrl, opt_out_link: log.optOutUrl };
  if (log.channel === "sms") {
    const stop = log.optOutUrl ? ` ${translate(log.language, "email.smsStop", { link: log.optOutUrl })}` : "";
    return smsProviderService.send({ phone: log.address, message: `${log.body}${stop}`, templateId: log.providerTemplateId, variables });
  }
  const orderedValues = log.variables?.__ordered || [];
  const tail = [log.buttonUrl, log.optOutUrl ? translate(log.language, "email.smsStop", { link: log.optOutUrl }) : ""].filter(Boolean).join("\n");
  return whatsappProviderService.send({ phone: log.address, title: log.subject, message: `${log.body}${tail ? `\n\n${tail}` : ""}`, language: log.language, templateId: log.providerTemplateId, orderedValues });
}

/** Sends one claimed row and records what happened. */
async function sendClaimed(log) {
  const status = providers[log.channel].getStatus();
  if (status.live && (await ContactBlock.exists({ address: String(log.address).toLowerCase() }))) {
    return finish(log, { status: "cancelled", error: "This number or address is on the do-not-contact list" });
  }
  try {
    const result = await transmit(log);
    if (!status.live) {
      return finish(log, { status: "not_sent", provider: "preview", error: "This channel is not connected to a provider yet" });
    }
    return finish(log, { status: "sent", provider: status.provider, providerMessageId: result.providerMessageId || "", sentAt: new Date(), error: "" });
  } catch (error) {
    const permanent = error.permanent || error.statusCode === 400;
    const giveUp = permanent || log.attempts >= MAX_MESSAGE_ATTEMPTS;
    logger.warn({ messageId: String(log._id), channel: log.channel, attempts: log.attempts, error: error.message }, "Message not sent");
    if (!giveUp) {
      const wait = MESSAGE_RETRY_MINUTES[Math.min(log.attempts - 1, MESSAGE_RETRY_MINUTES.length - 1)];
      return finish(log, { status: "queued", provider: status.provider, error: error.message, nextAttemptAt: new Date(Date.now() + wait * 60000) });
    }
    const failed = await finish(log, { status: "failed", provider: status.provider, error: error.message, failedAt: new Date() });
    await fallBackToSms(failed);
    return failed;
  }
}

/** A one-time code must not stay readable in the log once it has been handed over. */
const hideCode = (id) => MessageLog.updateOne({ _id: id }, [{ $set: { variables: {}, subject: "••••••", body: "••••••" } }], { updatePipeline: true });

export const messageQueueService = {
  /**
   * Adds one message to the queue. Give a template `code` with `variables`,
   * or a ready-made `raw` { subject, body, buttonLabel }.
   * Returns the row, or null when the same message is already queued.
   */
  async enqueue({
    channel, code = "", raw = null, variables = {}, language = "en", address, recipientName = "", patientRef = null, userRef = null, category,
    buttonUrl = "", optOutUrl = "", urgent = false, expiresAt = null, scheduledFor = null, fallbackPhone = "", notificationRef = null, reminderRef = null,
    campaignRef = null, fallbackOf = null, resendOf = null, createdBy = null, dedupeKey, ignoreSwitch = false,
  }) {
    if (code && !ignoreSwitch && (await notificationTemplateService.isOff(code, channel, language))) return null;
    const clinic = await getClinicInfo();
    const values = { clinic_name: clinic.shortName, recipient_name: recipientName, link: buttonUrl, ...variables };
    const rendered = code ? await notificationTemplateService.render(code, channel, values, language) : null;
    const text = rendered || (raw && { subject: fillTemplate(raw.subject, values), body: channel === "sms" ? `${raw.subject ? `${raw.subject}: ` : ""}${raw.body}` : raw.body, buttonLabel: raw.buttonLabel || "" });
    if (!text) throw new Error(`No wording found for "${code}" by ${channel}`);

    const start = scheduledFor ? new Date(scheduledFor) : new Date();
    const quietEnd = urgent ? null : quietUntil(DateTime.fromJSDate(start));
    const tooLate = quietEnd && expiresAt && quietEnd.toJSDate() > expiresAt;
    try {
      const log = await MessageLog.create({
        channel,
        templateCode: code,
        category: category || "system",
        language: text.language || language,
        recipientName,
        address,
        patientRef,
        userRef,
        subject: text.subject || "",
        body: text.body,
        buttonLabel: text.buttonLabel || "",
        buttonUrl,
        optOutUrl,
        variables: { ...values, ...(text.orderedValues ? { __ordered: text.orderedValues } : {}) },
        providerTemplateId: text.providerTemplateId || "",
        status: tooLate ? "cancelled" : "queued",
        error: tooLate ? "Falls in quiet hours (9 PM to 7 AM)" : "",
        nextAttemptAt: quietEnd ? quietEnd.toJSDate() : start,
        expiresAt,
        urgent,
        fallbackPhone,
        notificationRef,
        reminderRef,
        campaignRef,
        fallbackOf,
        resendOf,
        createdBy,
        dedupeKey,
      });
      return log.toObject();
    } catch (error) {
      if (error.code === 11000 && error.keyPattern?.dedupeKey) return null;
      throw error;
    }
  },

  /** Sends a queued row right now (sign-in codes don't wait for the worker). */
  async sendNow(log) {
    const claimed = await MessageLog.findOneAndUpdate(
      { _id: log._id, status: "queued" },
      { $set: { status: "sending", lockedUntil: new Date(Date.now() + MESSAGE_LOCK_MINUTES * 60000) }, $inc: { attempts: 1 } },
      { returnDocument: "after" },
    ).lean();
    if (!claimed) return null;
    const result = await sendClaimed(claimed);
    if (claimed.templateCode === "otp") {
      // Codes expire quickly, so a late retry helps nobody: the person asks for a new one.
      if (result.status === "queued") await finish(claimed, { status: "failed", failedAt: new Date() });
      await hideCode(claimed._id);
      return { ...result, status: result.status === "queued" ? "failed" : result.status };
    }
    return result;
  },

  /** The worker: sends everything that is due. Safe to run on several servers. */
  async processDue(limit = 100) {
    const counts = { sent: 0, failed: 0, retrying: 0, not_sent: 0, cancelled: 0 };
    for (let index = 0; index < limit; index += 1) {
      const now = new Date();
      const due = { $or: [{ status: "queued", nextAttemptAt: { $lte: now } }, { status: "sending", lockedUntil: { $lt: now } }] };
      const quiet = quietUntil();
      const log = await MessageLog.findOneAndUpdate(
        quiet ? { $and: [due, { urgent: true }] } : due,
        { $set: { status: "sending", lockedUntil: new Date(now.getTime() + MESSAGE_LOCK_MINUTES * 60000) }, $inc: { attempts: 1 } },
        { sort: { urgent: -1, nextAttemptAt: 1 }, returnDocument: "after" },
      ).lean();
      if (!log) break;
      if (log.expiresAt && log.expiresAt < now) {
        await finish(log, { status: "cancelled", error: "Too late to be useful" });
        counts.cancelled += 1;
        continue;
      }
      const result = await sendClaimed(log);
      counts[result.status === "queued" ? "retrying" : result.status] += 1;
    }
    return counts;
  },

  /** Sends a copy of an earlier message again; the original row stays as it was. */
  async resend(id, actor) {
    const log = await MessageLog.findById(id).lean();
    if (!log) throw Object.assign(new Error("Message not found"), { statusCode: 404 });
    if (log.channel === "push" || log.templateCode === "otp" || ["queued", "sending"].includes(log.status)) {
      throw Object.assign(new Error("This message can't be sent again"), { statusCode: 409 });
    }
    const quietEnd = quietUntil();
    const { channel, templateCode, category, language, recipientName, address, patientRef, userRef, subject, body, buttonLabel, buttonUrl, optOutUrl, variables, fallbackPhone } = log;
    // The provider's template ID may have been added since the first try.
    const template = templateCode ? await notificationTemplateService.findByCode(templateCode, channel, language) : null;
    const copy = await MessageLog.create({
      channel, templateCode, category, language, recipientName, address, patientRef, userRef, subject, body, buttonLabel, buttonUrl, optOutUrl, variables, fallbackPhone,
      providerTemplateId: template?.providerTemplateId || log.providerTemplateId,
      nextAttemptAt: quietEnd ? quietEnd.toJSDate() : new Date(),
      resendOf: log._id,
      createdBy: actor?.sub || null,
    });
    return copy.toObject();
  },

  /** Delivery report from a provider. `outcome` is "delivered" or "failed". */
  async recordReport(providerMessageId, outcome, reason = "") {
    if (!providerMessageId) return false;
    const log = await MessageLog.findOne({ providerMessageId, status: { $in: ["sent", "delivered"] } }).lean();
    if (!log) return false;
    if (outcome === "delivered") {
      await finish(log, { status: "delivered", deliveredAt: new Date() });
      return true;
    }
    if (log.status === "delivered") return false;
    const failed = await finish(log, { status: "failed", failedAt: new Date(), error: String(reason || "The provider could not deliver it").slice(0, 300) });
    await fallBackToSms(failed);
    return true;
  },

  /** Push results are logged too, so the Message Center shows every channel. */
  async logPush({ notification, recipient, title, message, sent, error = "" }) {
    await MessageLog.create({
      channel: "push",
      templateCode: notification.templateCode || notification.metadata?.reminderType || "",
      category: notification.category,
      recipientName: recipient.fullName || "",
      userRef: recipient._id,
      patientRef: notification.recipientPatient || null,
      subject: title,
      body: message,
      status: sent ? "sent" : "failed",
      provider: "web-push",
      attempts: 1,
      sentAt: sent ? new Date() : null,
      failedAt: sent ? null : new Date(),
      error,
      notificationRef: notification._id,
    }).catch((failure) => logger.warn({ message: failure.message }, "Could not log push message"));
  },
};
