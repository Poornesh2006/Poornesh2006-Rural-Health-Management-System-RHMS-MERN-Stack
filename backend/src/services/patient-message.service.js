import { DateTime } from "luxon";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { FREQUENT_CODES, MESSAGE_LINKS } from "../constants/messages.js";
import { ROLES } from "../constants/roles.js";
import { NotificationPreference } from "../models/notification-preference.model.js";
import { Patient } from "../models/patient.model.js";
import { DEFAULT_REMINDER_PREFERENCE, ReminderPreference } from "../models/reminder-preference.model.js";
import { User } from "../models/user.model.js";
import { localeOf, normaliseLanguage } from "../utils/i18n.js";
import { toE164India } from "./channels/outbox.js";
import { bothScripts } from "../utils/person-name.js";
import { namesService } from "./names.service.js";
import { getClinicInfo } from "./clinic-info.service.js";
import { familyService } from "./family.service.js";
import { messageQueueService } from "./message-queue.service.js";
import { notificationTemplateService } from "./notification-template.service.js";
import { notificationService } from "./notification.service.js";
import { optOutLink } from "./opt-out.service.js";

/*
 * Sends one message about a patient to everyone who should get it:
 *   - the patient: bell + push if they use the app, and email / SMS / WhatsApp
 *     as they chose (a patient without an app login still gets email or SMS);
 *   - each family manager who looks after them, with the member's name.
 * Texts come from the templates table, in each reader's own language.
 */

export const isPlaceholderEmail = (email = "") => !email || email.endsWith("@patient.rhms.local");

/** Which switch in the patient's settings controls each message. */
const CODE_TO_SWITCH = {
  appointment_booked: "appointmentMessages",
  appointment_rescheduled: "appointmentMessages",
  appointment_cancelled: "appointmentMessages",
  prescription_added: "recordUpdates",
  report_uploaded: "recordUpdates",
  payment_receipt: "recordUpdates",
  visit_feedback: "recordUpdates",
  birthday: "greetings",
  yearly_checkup: "yearlyCheckup",
  announcement: "announcements",
};

export const formatDay = (value, language) =>
  (typeof value === "string" ? DateTime.fromISO(value) : DateTime.fromJSDate(new Date(value)).setZone(CLINIC_TIMEZONE)).setLocale(localeOf(language)).toFormat("ccc, d LLL yyyy");
export const formatClock = (value, language) =>
  (typeof value === "string" ? DateTime.fromFormat(value, "HH:mm") : DateTime.fromJSDate(new Date(value)).setZone(CLINIC_TIMEZONE)).setLocale(localeOf(language)).toFormat("h:mm a");

const appLink = (path) => (path ? `${env.frontendUrl.replace(/\/$/, "")}${path}` : "");

async function loadPerson(patient, user) {
  const [stored, account] = await Promise.all([
    ReminderPreference.findOne({ patientRef: patient._id }).lean(),
    user ? NotificationPreference.findOne({ user: user._id }, "preferredLanguage").lean() : null,
  ]);
  return {
    user,
    patient,
    language: normaliseLanguage(account?.preferredLanguage || patient.preferredLanguage),
    phone: user?.phone || patient.phone || "",
    email: isPlaceholderEmail(user?.email) ? patient.email || "" : user.email,
    preference: { ...DEFAULT_REMINDER_PREFERENCE, ...(stored || {}), channels: { ...DEFAULT_REMINDER_PREFERENCE.channels, ...(stored?.channels || {}) } },
  };
}

/** Outside channels for this person. SMS stands in when no email address is on file. */
function outsideChannels(person, code, only) {
  const { channels, smsFallback } = person.preference;
  const phone = toE164India(person.phone);
  if (only) {
    // An admin picked the channels: use them unless the patient opted out.
    const list = [];
    if (only.includes("email") && person.email && channels.email) list.push("email");
    if (only.includes("whatsapp") && phone && channels.whatsapp) list.push("whatsapp");
    if (only.includes("sms") && phone && (channels.sms || smsFallback)) list.push("sms");
    return list;
  }
  const list = [];
  if (channels.email && person.email) list.push("email");
  if (channels.whatsapp && phone) list.push("whatsapp");
  if (channels.sms && phone) list.push("sms");
  if (!list.length && smsFallback && phone && !FREQUENT_CODES.includes(code)) list.push("sms");
  return list;
}

export const patientMessageService = {
  /**
   * @param patientRef   the patient the message is about
   * @param code         template code (constants/message-templates.js)
   * @param variables    (language) => values for the template
   * @param inApp        optional (language, familyName) => { title, message } for the bell;
   *                     default is the in-app template
   * @param onlyChannels channels an admin picked for an announcement
   * Returns { deliveries, channels, notificationRef } or { skipped: reason }.
   */
  async send({
    patientRef, code, variables = () => ({}), inApp = null, category = "system", priority = "normal", relatedEntityType = "", relatedEntityId = "", actionUrl,
    reminderRef = null, campaignRef = null, createdBy = null, expiresAt = null, onlyChannels = null, includeManagers = true, metadata = {}, dedupeKey = "",
  }) {
    const patient = await Patient.findById(patientRef).lean();
    if (!patient) return { skipped: "Patient record was archived" };

    const switchName = CODE_TO_SWITCH[code];
    const user = await User.findOne({ role: ROLES.PATIENT, patientRef: patient._id, isActive: true }, "_id fullName phone email").lean();
    const managers = includeManagers ? await familyService.managersToNotify(patient._id) : [];

    const people = [];
    // Children and elders without their own login: their manager gets it, not a shared phone twice.
    if (user || !managers.length) people.push({ ...(await loadPerson(patient, user)), familyName: "", label: "patient" });
    for (const manager of managers) {
      if (!manager.user.patientRef) continue;
      const [managerPatient, managerUser] = await Promise.all([Patient.findById(manager.user.patientRef).lean(), User.findById(manager.user._id, "_id fullName phone email").lean()]);
      if (managerPatient && managerUser) people.push({ ...(await loadPerson(managerPatient, managerUser)), familyName: manager.name, label: `family:${manager.name}` });
    }

    const clinic = await getClinicInfo();
    const deliveries = [];
    const usedAddresses = new Set();
    let notificationRef = null;
    let optedOut = 0;

    for (const person of people) {
      if (switchName && person.preference[switchName] === false) {
        optedOut += 1;
        continue;
      }
      const { language } = person;
      const name = person.familyName || patient.fullName;
      const names = Object.fromEntries(await Promise.all(Object.entries(variables(language)).map(async ([key, value]) => [key, key === "doctor_name" ? await namesService.inLanguage(language, value) : value])));
      const recipient = person.patient.firstName || person.patient.fullName;
      const greetingName = language === "ta" ? bothScripts(recipient, person.patient.firstNameTa) : recipient;
      const values = { patient_name: await namesService.inLanguage(language, name), patient_id: patient.patientId, clinic_name: clinic.shortName, recipient_name: greetingName, ...names };
      const link = actionUrl || MESSAGE_LINKS[code] || "";

      // 1) The app itself: bell, plus push on devices that turned it on.
      if (person.user && (!onlyChannels || onlyChannels.includes("in_app"))) {
        const text = inApp
          ? inApp(language, person.familyName)
          : await notificationTemplateService.render(code, "in_app", values, language).then((row) => row && { title: row.subject, message: row.body });
        if (text) {
          const notification = await notificationService.create({
            recipientUser: person.user._id,
            recipientPatient: person.patient._id,
            category,
            priority,
            title: text.title,
            message: text.message,
            channels: ["in_app", ...(person.preference.channels.push ? ["push"] : [])],
            relatedEntityType,
            relatedEntityId: String(relatedEntityId || ""),
            actionUrl: link || "/",
            metadata: { ...metadata, channelSource: "reminder-settings", messageCode: code, ...(person.familyName ? { forFamilyMember: patient.patientId } : {}) },
          });
          notificationRef ||= notification._id;
          for (const item of notification.deliveries || []) deliveries.push({ channel: item.channel, status: item.status, failureReason: item.failureReason || "", recipient: person.label });
        }
      }

      // 2) Email, SMS, WhatsApp: queued for the worker.
      const channels = outsideChannels(person, code, onlyChannels);
      const phone = toE164India(person.phone) || "";
      for (const channel of channels) {
        const address = channel === "email" ? person.email : phone;
        if (usedAddresses.has(`${channel}:${address}`)) continue;
        usedAddresses.add(`${channel}:${address}`);
        const log = await messageQueueService.enqueue({
          channel,
          code,
          variables: values,
          language,
          address,
          recipientName: greetingName,
          patientRef: patient._id,
          userRef: person.user?._id || null,
          category,
          buttonUrl: appLink(link),
          optOutUrl: await optOutLink(person.patient._id),
          expiresAt,
          fallbackPhone: channel === "email" && person.preference.smsFallback && !channels.includes("sms") ? phone : "",
          reminderRef,
          campaignRef,
          createdBy,
          dedupeKey: dedupeKey ? `${dedupeKey}:${channel}:${address}` : undefined,
        });
        if (log) deliveries.push({ channel, status: log.status, failureReason: log.error || "", recipient: person.label, messageId: String(log._id) });
      }
    }

    if (!deliveries.length) return { skipped: optedOut ? "Patient turned this message off" : "No phone, email or app login to reach the patient" };
    return { deliveries, channels: [...new Set(deliveries.map((item) => item.channel))], notificationRef };
  },

  /** For events (booking, upload …): a messaging problem must never undo the action itself. */
  async sendSafely(options) {
    try {
      return await this.send(options);
    } catch (error) {
      logger.error({ code: options.code, message: error.message, stack: error.stack }, "Patient message could not be prepared");
      return { skipped: error.message };
    }
  },
};
