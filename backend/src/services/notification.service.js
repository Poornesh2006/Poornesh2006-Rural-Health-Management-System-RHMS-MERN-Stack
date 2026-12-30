import { NotificationPreference } from "../models/notification-preference.model.js";
import { translate } from "../utils/i18n.js";
import { Notification } from "../models/notification.model.js";
import { Patient } from "../models/patient.model.js";
import { PushSubscription } from "../models/push-subscription.model.js";
import { User } from "../models/user.model.js";
import { notificationRepository } from "../repositories/notification.repository.js";
import { generateAuditId } from "../utils/id-generator.js";
import { socketService } from "./socket.service.js";
import { metricsService } from "./metrics.service.js";
import { notificationPreferenceService } from "./notification-preference.service.js";
import { notificationTemplateService } from "./notification-template.service.js";
import { pushProviderService } from "./push-provider.service.js";
import { messageQueueService } from "./message-queue.service.js";
import { optOutLink } from "./opt-out.service.js";
import { env } from "../config/env.js";

function mapLegacyPriority(type = "info") {
  if (type === "danger") return "critical";
  if (type === "warning") return "high";
  return "normal";
}

function buildRooms(notification) {
  const rooms = [];
  if (notification.recipientRole) rooms.push(`role:${notification.recipientRole}`);
  if (notification.recipientUser) rooms.push(`user:${notification.recipientUser}`);
  return rooms;
}

async function loadRecipients(notification) {
  if (notification.recipientUser) {
    const user = await User.findById(notification.recipientUser).lean();
    return user ? [user] : [];
  }

  if (notification.recipientRole) {
    return User.find({ role: notification.recipientRole, isActive: true }).lean();
  }

  return [];
}

/** Placeholder login emails given to patients without an email address. */
const isPlaceholderEmail = (email = "") => email.endsWith("@patient.rhms.local");

/** Real email for a recipient: the user's, or for patients the one on their record. */
async function emailFor(recipient, notification) {
  if (recipient.email && !isPlaceholderEmail(recipient.email)) return recipient.email;
  if (notification.recipientPatient) {
    const patient = await Patient.findById(notification.recipientPatient, "email").lean();
    if (patient?.email) return patient.email;
  }
  return "";
}

async function sendChannel(notification, recipient, channel, preference) {
  // Reminders carry channels the patient chose in their reminder settings,
  // so the older per-user channel switches don't apply to them.
  const chosenByPatient = notification.metadata?.channelSource === "reminder-settings";
  if (!chosenByPatient && !notificationPreferenceService.allowsChannel(preference, notification.category, channel)) {
    return { channel, status: "cancelled", failureReason: "Preference disabled" };
  }

  const rendered = notification.templateCode
    ? await notificationTemplateService.render(
        notification.templateCode,
        channel,
        notification.metadata,
        preference.preferredLanguage,
      )
    : null;

  const title = rendered?.subject || notification.title;
  const message = rendered?.body || notification.message;

  // Email, SMS and WhatsApp go through the message queue (logged, retried, quiet hours).
  if (channel === "email" || channel === "sms" || channel === "whatsapp") {
    const address = channel === "email" ? await emailFor(recipient, notification) : recipient.phone;
    if (!address) return { channel, status: "cancelled", failureReason: channel === "email" ? "No email address on file" : "No mobile number" };
    const askedFor = notification.metadata?.reminderType === "test"; // the person is waiting for it
    const log = await messageQueueService.enqueue({
      channel,
      raw: { subject: title, body: message, buttonLabel: notification.actionUrl ? translate(preference.preferredLanguage, "email.openApp") : "" },
      language: preference.preferredLanguage,
      address,
      recipientName: recipient.fullName || "",
      userRef: recipient._id,
      patientRef: notification.recipientPatient,
      category: notification.category,
      buttonUrl: notification.actionUrl ? `${env.frontendUrl.replace(/\/$/, "")}${notification.actionUrl}` : "",
      optOutUrl: recipient.patientRef ? await optOutLink(recipient.patientRef) : "",
      urgent: askedFor,
      notificationRef: notification._id,
    });
    const result = askedFor ? await messageQueueService.sendNow(log) : log;
    return { channel, status: result.status === "not_sent" ? "cancelled" : result.status, failureReason: result.error || "", providerMessageId: result.providerMessageId || "", deliveredAt: result.sentAt || null };
  }

  if (channel === "push") {
    const subscriptions = await PushSubscription.find({ user: recipient._id, activeStatus: true }).lean();
    if (!subscriptions.length) return { channel, status: "cancelled", failureReason: "Phone notifications not turned on" };
    const sent = await pushProviderService.send({ ...notification, title, message }, subscriptions);
    await messageQueueService.logPush({ notification, recipient, title, message, sent: sent.length > 0, error: sent.length ? "" : "Push service rejected the message" });
    return {
      channel,
      status: sent.length ? "sent" : "failed",
      providerMessageId: sent[0]?.providerMessageId || "",
      deliveredAt: sent.length ? new Date() : null,
      failureReason: sent.length ? "" : "Push service rejected the message",
    };
  }

  return { channel: "in_app", status: "delivered", deliveredAt: new Date() };
}

/** Title and message in the reader's language when the notification has keys. */
function localise(item, language) {
  if (!item.titleKey) return item;
  return {
    ...item,
    title: translate(language, item.titleKey, item.vars),
    message: item.messageKey ? translate(language, item.messageKey, item.vars) : item.message,
  };
}

export const notificationService = {
  async create(payload) {
    const normalizedPayload = {
      notificationNumber: payload.notificationNumber || await generateAuditId("NTF"),
      recipientUser: payload.recipientUser || null,
      recipientPatient: payload.recipientPatient || null,
      recipientRole: payload.recipientRole || payload.audienceRole || "",
      category: payload.category || "system",
      // Staff alerts carry a translation key: stored in English, shown in the reader's language.
      title: payload.titleKey ? translate("en", payload.titleKey, payload.vars) : payload.title,
      message: payload.messageKey ? translate("en", payload.messageKey, payload.vars) : payload.message || payload.description,
      titleKey: payload.titleKey || "",
      messageKey: payload.messageKey || "",
      vars: payload.vars || {},
      priority: payload.priority || mapLegacyPriority(payload.type),
      channels: payload.channels?.length ? payload.channels : ["in_app"],
      status: payload.scheduledFor ? "queued" : "sent",
      relatedEntityType: payload.relatedEntityType || payload.entityType || "",
      relatedEntityId: payload.relatedEntityId || payload.entityId || "",
      actionUrl: payload.actionUrl || "",
      templateCode: payload.templateCode || "",
      scheduledFor: payload.scheduledFor || null,
      metadata: payload.metadata || {},
      createdBy: payload.createdBy || null,
    };

    const notification = await notificationRepository.create(normalizedPayload);
    socketService.emit("notification:created", notification, buildRooms(notification));

    if (!normalizedPayload.scheduledFor) {
      await this.dispatch(notification._id);
    }

    return Notification.findById(notification._id).lean();
  },

  async dispatch(notificationId) {
    const notification = await Notification.findById(notificationId).lean();
    if (!notification) {
      return null;
    }

    const recipients = await loadRecipients(notification);
    const deliveries = [];

    try {
      for (const recipient of recipients) {
        const preference = await notificationPreferenceService.getForUser(recipient._id);
        for (const channel of notification.channels) {
          // One failing channel (e.g. SMS provider down) must not block the others.
          const delivery = await sendChannel(notification, recipient, channel, preference).catch((error) => ({
            channel,
            status: "failed",
            failureReason: error.message,
          }));
          deliveries.push({
            ...delivery,
            attempts: 1,
            failedAt: delivery.status === "failed" ? new Date() : null,
          });
        }
      }

      const failed = deliveries.find((item) => item.status === "failed");
      const updated = await notificationRepository.updateDelivery(notificationId, {
        deliveries,
        status: failed ? "failed" : "delivered",
        sentAt: new Date(),
        deliveredAt: failed ? null : new Date(),
        failedAt: failed ? new Date() : null,
        failureReason: failed?.failureReason || "",
      });

      if (failed) {
        metricsService.increment("notificationFailures");
      }

      socketService.emit("notification:updated", updated, buildRooms(updated));
      return updated;
    } catch (error) {
      metricsService.increment("notificationFailures");
      return notificationRepository.updateDelivery(notificationId, {
        status: "failed",
        failedAt: new Date(),
        failureReason: error.message,
      });
    }
  },

  async dispatchDueScheduled() {
    const due = await notificationRepository.findDueScheduled();
    await Promise.all(due.map((item) => this.dispatch(item._id)));
    return due.length;
  },

  async listForUser(user, filters) {
    const result = await notificationRepository.listForUser(user, filters);
    const language = (await NotificationPreference.findOne({ user: user.sub }).select("preferredLanguage").lean())?.preferredLanguage || "en";
    result.items = (result.items || []).map((item) => localise(item, language));
    const unreadCount = await notificationRepository.countUnread(user);
    return {
      ...result,
      unreadCount,
    };
  },

  async markAsRead(user, id) {
    return notificationRepository.markAsRead(user, id);
  },

  async markAllAsRead(user) {
    await notificationRepository.markAllAsRead(user);
    return { success: true };
  },
};
