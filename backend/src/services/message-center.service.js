import mongoose from "mongoose";
import { DateTime } from "luxon";
import { z } from "zod";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { MESSAGE_CHANNELS, MESSAGE_STATUSES, QUIET_HOURS } from "../constants/messages.js";
import { ROLES } from "../constants/roles.js";
import { ContactBlock } from "../models/contact-block.model.js";
import { FamilyLink } from "../models/family-link.model.js";
import { MessageCampaign } from "../models/message-campaign.model.js";
import { MessageLog } from "../models/message-log.model.js";
import { Notification } from "../models/notification.model.js";
import { Patient } from "../models/patient.model.js";
import { User } from "../models/user.model.js";
import { bothScripts } from "../utils/person-name.js";
import { escapeRegex } from "../utils/security.js";
import { auditService } from "./audit.service.js";
import { maskAddress, toE164India } from "./channels/outbox.js";
import { emailProviderService } from "./email-provider.service.js";
import { messageQueueService } from "./message-queue.service.js";
import { fillTemplate } from "./notification-template.service.js";
import { patientMessageService } from "./patient-message.service.js";
import { pushProviderService } from "./push-provider.service.js";
import { smsProviderService } from "./sms-provider.service.js";
import { whatsappProviderService } from "./whatsapp-provider.service.js";

/* The admin's Message Center: delivery log, figures, announcements and blocked contacts. */

function httpError(statusCode, message, field) {
  return Object.assign(new Error(message), { statusCode, ...(field ? { errors: [{ field, message }] } : {}) });
}
const objectId = (id, what) => {
  if (!mongoose.isValidObjectId(id)) throw httpError(404, `${what} not found`);
  return id;
};

const toView = (log) => ({
  id: String(log._id),
  channel: log.channel,
  templateCode: log.templateCode,
  category: log.category,
  language: log.language,
  recipientName: log.recipientName,
  address: maskAddress(log.address),
  subject: log.subject,
  body: log.body,
  status: log.status,
  provider: log.provider,
  attempts: log.attempts,
  error: log.error,
  createdAt: log.createdAt,
  nextAttemptAt: log.status === "queued" ? log.nextAttemptAt : null,
  sentAt: log.sentAt,
  deliveredAt: log.deliveredAt,
  failedAt: log.failedAt,
  isFallback: Boolean(log.fallbackOf),
  isResend: Boolean(log.resendOf),
  canResend: log.channel !== "push" && log.templateCode !== "otp" && ["failed", "not_sent", "cancelled", "sent"].includes(log.status),
});

const campaignSchema = z
  .object({
    title: z.string().trim().min(3, "Write a short title").max(100, "Keep the title under 100 characters"),
    message: z.string().trim().min(5, "Write the message").max(1000, "Keep the message under 1000 characters"),
    titleTa: z.string().trim().max(100).optional().default(""),
    messageTa: z.string().trim().max(1000).optional().default(""),
    channels: z.array(z.enum(["in_app", "email", "sms", "whatsapp"])).min(1, "Choose at least one way to send it"),
    audience: z.object({ type: z.enum(["patient", "condition", "village", "everyone"]), value: z.string().trim().max(120).optional().default("") }),
    /** Clinic-local "2027-01-04T10:30"; empty = now. */
    scheduledFor: z.string().trim().optional().default(""),
  })
  .refine((value) => value.audience.type === "everyone" || value.audience.value, { path: ["audience"], message: "Choose who gets this message" });

/** Active patients in an audience. */
function audienceQuery({ type, value }) {
  const base = { deletedAt: null, status: "active" };
  if (type === "patient") return { deletedAt: null, patientId: value.toUpperCase() };
  if (type === "condition") return { ...base, "medicalFlags.chronicDiseases": new RegExp(escapeRegex(value), "i") };
  if (type === "village") return { ...base, "address.village": new RegExp(`^${escapeRegex(value)}$`, "i") };
  return base;
}

/**
 * The patients whose own contact details are used. A child or elder without a
 * login is reached through the family manager, who gets the message once.
 */
async function resolveRecipients(audience) {
  const patients = await Patient.find(audienceQuery(audience), "_id").lean();
  const ids = patients.map((patient) => patient._id);
  const [withLogin, links] = await Promise.all([
    User.distinct("patientRef", { role: ROLES.PATIENT, patientRef: { $in: ids }, isActive: true }),
    FamilyLink.find({ memberPatient: { $in: ids }, status: "active", notifyManager: true }, "memberPatient managerPatient").lean(),
  ]);
  const own = new Set(withLogin.map(String));
  const managers = new Map(links.map((link) => [String(link.memberPatient), String(link.managerPatient)]));
  return [...new Set(ids.map((id) => (own.has(String(id)) ? String(id) : managers.get(String(id)) || String(id))))];
}

const campaignView = (row, counts = {}) => ({
  id: String(row._id),
  title: row.title,
  message: row.message,
  titleTa: row.titleTa,
  messageTa: row.messageTa,
  channels: row.channels,
  audience: row.audience,
  scheduledFor: row.scheduledFor,
  status: row.status,
  recipientCount: row.recipientCount,
  createdByName: row.createdByName,
  createdAt: row.createdAt,
  finishedAt: row.finishedAt,
  counts,
});

export const messageCenterService = {
  /** Which channels have provider keys. */
  channels() {
    return {
      quietHours: QUIET_HOURS,
      channels: [
        emailProviderService.getStatus(),
        smsProviderService.getStatus(),
        whatsappProviderService.getStatus(),
        { ...pushProviderService.getStatus(), live: pushProviderService.getStatus().configured },
      ].map(({ channel, provider, configured, live }) => ({ channel, provider, configured, live })),
    };
  },

  async list(query = {}) {
    const filter = {};
    if (MESSAGE_CHANNELS.includes(query.channel)) filter.channel = query.channel;
    if (MESSAGE_STATUSES.includes(query.status)) filter.status = query.status;
    if (typeof query.code === "string" && query.code) filter.templateCode = query.code;
    if (query.campaign && mongoose.isValidObjectId(query.campaign)) filter.campaignRef = new mongoose.Types.ObjectId(String(query.campaign));
    const day = (value, end) => {
      const date = DateTime.fromISO(String(value || ""), { zone: CLINIC_TIMEZONE });
      return date.isValid ? (end ? date.endOf("day") : date.startOf("day")).toJSDate() : null;
    };
    const from = day(query.from);
    const to = day(query.to, true);
    if (from || to) filter.createdAt = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
    const search = String(query.search || "").trim();
    if (search) {
      const text = new RegExp(escapeRegex(search), "i");
      const patients = await Patient.find({ $or: [{ patientId: text }, { fullName: text }] }, "_id").limit(100).lean();
      filter.$or = [{ recipientName: text }, { address: text }, { patientRef: { $in: patients.map((patient) => patient._id) } }];
    }
    const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
    const page = Math.max(Number(query.page) || 1, 1);
    const [items, total] = await Promise.all([
      MessageLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      MessageLog.countDocuments(filter),
    ]);
    return { items: items.map(toView), pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
  },

  async stats() {
    const today = DateTime.now().setZone(CLINIC_TIMEZONE).startOf("day");
    const weekAgo = today.minus({ days: 6 }).toJSDate();
    const dayOf = { $dateToString: { date: "$createdAt", format: "%Y-%m-%d", timezone: CLINIC_TIMEZONE } };
    const [sentToday, failedToday, waiting, week, daily] = await Promise.all([
      MessageLog.countDocuments({ status: { $in: ["sent", "delivered"] }, sentAt: { $gte: today.toJSDate() } }),
      MessageLog.countDocuments({ status: "failed", failedAt: { $gte: today.toJSDate() } }),
      MessageLog.countDocuments({ status: { $in: ["queued", "sending"] } }),
      MessageLog.aggregate([{ $match: { createdAt: { $gte: weekAgo } } }, { $group: { _id: { channel: "$channel", status: "$status" }, n: { $sum: 1 } } }]),
      MessageLog.aggregate([
        { $match: { createdAt: { $gte: weekAgo }, status: { $in: ["sent", "delivered", "failed"] } } },
        { $group: { _id: { day: dayOf, failed: { $eq: ["$status", "failed"] } }, n: { $sum: 1 } } },
      ]),
    ]);
    const sum = (statuses, channel) =>
      week.filter((row) => statuses.includes(row._id.status) && (!channel || row._id.channel === channel)).reduce((total, row) => total + row.n, 0);
    const reached = sum(["sent", "delivered"]);
    const failed = sum(["failed"]);
    return {
      sentToday,
      failedToday,
      waiting,
      notSentWeek: sum(["not_sent"]),
      /** Share of finished messages in the last 7 days that were not rejected or bounced. */
      deliveryRate: reached + failed ? Math.round((reached / (reached + failed)) * 1000) / 10 : null,
      byChannel: MESSAGE_CHANNELS.map((channel) => ({ channel, sent: sum(["sent", "delivered"], channel), failed: sum(["failed"], channel) })),
      daily: Array.from({ length: 7 }, (_, index) => {
        const day = today.minus({ days: 6 - index }).toISODate();
        const count = (isFailed) => daily.find((row) => row._id.day === day && row._id.failed === isFailed)?.n || 0;
        return { day, sent: count(false), failed: count(true) };
      }),
    };
  },

  async resend(id, actor) {
    const copy = await messageQueueService.resend(objectId(id, "Message"), actor);
    await auditService.record({ actor, action: "message_resent", resourceType: "message", resourceId: String(id) });
    return toView(copy);
  },

  /** What an admin can choose from when writing an announcement, with live counts. */
  async audienceOptions() {
    const base = { deletedAt: null, status: "active" };
    const [everyone, conditions, villages] = await Promise.all([
      Patient.countDocuments(base),
      Patient.aggregate([{ $match: base }, { $unwind: "$medicalFlags.chronicDiseases" }, { $group: { _id: "$medicalFlags.chronicDiseases", n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 50 }]),
      Patient.aggregate([{ $match: { ...base, "address.village": { $nin: ["", null] } } }, { $group: { _id: "$address.village", n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 100 }]),
    ]);
    const view = (rows) => rows.map((row) => ({ value: row._id, count: row.n }));
    return { everyone, conditions: view(conditions), villages: view(villages) };
  },

  async listCampaigns() {
    const rows = await MessageCampaign.find().sort({ createdAt: -1 }).limit(100).lean();
    const counts = await MessageLog.aggregate([
      { $match: { campaignRef: { $in: rows.map((row) => row._id) } } },
      { $group: { _id: { campaign: "$campaignRef", status: "$status" }, n: { $sum: 1 } } },
    ]);
    const countsOf = (id) => Object.fromEntries(counts.filter((item) => String(item._id.campaign) === String(id)).map((item) => [item._id.status, item.n]));
    return rows.map((row) => campaignView(row, countsOf(row._id)));
  },

  async createCampaign(body, actor) {
    const input = campaignSchema.parse(body || {});
    let when = DateTime.now();
    if (input.scheduledFor) {
      when = DateTime.fromISO(input.scheduledFor, { zone: CLINIC_TIMEZONE });
      if (!when.isValid) throw httpError(400, "Choose a valid date and time", "scheduledFor");
      if (when < DateTime.now().minus({ minutes: 5 })) throw httpError(400, "Choose a time in the future", "scheduledFor");
      if (when > DateTime.now().plus({ days: 180 })) throw httpError(400, "Choose a time within the next 6 months", "scheduledFor");
    }
    const recipients = await Patient.countDocuments(audienceQuery(input.audience));
    if (!recipients) throw httpError(400, "No patients match this choice", "audience");
    const row = await MessageCampaign.create({
      ...input,
      scheduledFor: when.toJSDate(),
      recipientCount: recipients,
      createdBy: actor.sub,
      createdByName: actor.fullName,
    });
    await auditService.record({
      actor,
      action: "announcement_created",
      resourceType: "announcement",
      resourceId: String(row._id),
      metadata: { audience: input.audience, channels: input.channels },
    });
    // The background job picks it up within 30 seconds of its time.
    return campaignView(row.toObject());
  },

  async cancelCampaign(id, actor) {
    const row = await MessageCampaign.findOneAndUpdate({ _id: objectId(id, "Announcement"), status: "scheduled" }, { $set: { status: "cancelled" } }, { returnDocument: "after" }).lean();
    if (!row) throw httpError(409, "Only announcements that haven't started can be cancelled");
    await auditService.record({ actor, action: "announcement_cancelled", resourceType: "announcement", resourceId: String(id) });
    return campaignView(row);
  },

  /** Background job: sends announcements whose time has come. */
  async runDueCampaigns() {
    let sent = 0;
    for (;;) {
      const now = new Date();
      const lock = () => new Date(Date.now() + 10 * 60000);
      const campaign = await MessageCampaign.findOneAndUpdate(
        { $or: [{ status: "scheduled", scheduledFor: { $lte: now } }, { status: "sending", lockedUntil: { $lt: now } }] },
        { $set: { status: "sending", lockedUntil: lock(), startedAt: now } },
        { sort: { scheduledFor: 1 }, returnDocument: "after" },
      ).lean();
      if (!campaign) return sent;

      const recipients = await resolveRecipients(campaign.audience);
      for (const [index, patientRef] of recipients.entries()) {
        if (index % 50 === 49) await MessageCampaign.updateOne({ _id: campaign._id }, { $set: { lockedUntil: lock() } });
        // After a restart, skip people who already have this one in the app.
        const already = await Notification.exists({ "metadata.campaignId": String(campaign._id), recipientPatient: patientRef });
        const channels = already ? campaign.channels.filter((channel) => channel !== "in_app") : campaign.channels;
        if (!channels.length) continue;
        const person = await Patient.findById(patientRef, "fullName fullNameTa").lean();
        const nameIn = (language) => (language === "ta" ? bothScripts(person?.fullName, person?.fullNameTa) : person?.fullName) || "";
        await patientMessageService.sendSafely({
          patientRef,
          code: "announcement",
          category: "administrative",
          variables: (language) => ({
            title: fillTemplate((language === "ta" && campaign.titleTa) || campaign.title, { patient_name: nameIn(language) }),
            message: fillTemplate((language === "ta" && campaign.messageTa) || campaign.message, { patient_name: nameIn(language) }),
          }),
          relatedEntityType: "announcement",
          relatedEntityId: campaign._id,
          onlyChannels: channels,
          includeManagers: false,
          campaignRef: campaign._id,
          createdBy: campaign.createdBy,
          metadata: { campaignId: String(campaign._id) },
          dedupeKey: `campaign:${campaign._id}`,
        });
        sent += 1;
      }
      await MessageCampaign.updateOne({ _id: campaign._id }, { $set: { status: "sent", finishedAt: new Date(), lockedUntil: null, recipientCount: recipients.length } });
    }
  },

  async listBlocks() {
    const rows = await ContactBlock.find().sort({ createdAt: -1 }).limit(500).lean();
    return rows.map((row) => ({ id: String(row._id), address: row.address, reason: row.reason, createdAt: row.createdAt }));
  },

  async addBlock(body, actor) {
    const input = z
      .object({ address: z.string().trim().min(5, "Enter a phone number or email address").max(160), reason: z.string().trim().max(200).optional().default("") })
      .parse(body || {});
    const address = toE164India(input.address) || (z.string().email().safeParse(input.address).success ? input.address.toLowerCase() : null);
    if (!address) throw httpError(400, "Enter a 10-digit mobile number or an email address", "address");
    await ContactBlock.updateOne({ address }, { $set: { reason: input.reason, createdBy: actor.sub } }, { upsert: true });
    await auditService.record({ actor, action: "contact_blocked", resourceType: "contact", resourceId: maskAddress(address) });
    return this.listBlocks();
  },

  async removeBlock(id, actor) {
    const row = await ContactBlock.findByIdAndDelete(objectId(id, "Contact")).lean();
    if (!row) throw httpError(404, "Contact not found");
    await auditService.record({ actor, action: "contact_unblocked", resourceType: "contact", resourceId: maskAddress(row.address) });
    return this.listBlocks();
  },
};
