import { randomBytes } from "node:crypto";
import { z } from "zod";
import { env } from "../config/env.js";
import { Patient } from "../models/patient.model.js";
import { DEFAULT_REMINDER_PREFERENCE, ReminderPreference } from "../models/reminder-preference.model.js";
import { auditService } from "./audit.service.js";

/*
 * The "stop these messages" link at the end of every email and SMS. The link
 * holds a random code and works without signing in; it only shows the first
 * name and lets the person change channels, nothing else.
 */

const newToken = () => randomBytes(9).toString("base64url");

export async function optOutLink(patientRef) {
  let row = await ReminderPreference.findOne({ patientRef }, "optOutToken").lean();
  if (!row?.optOutToken) {
    await ReminderPreference.updateOne({ patientRef, optOutToken: { $exists: false } }, { $set: { optOutToken: newToken() } }, { upsert: true, setDefaultsOnInsert: true }).catch((error) => {
      if (error.code !== 11000) throw error; // someone else created it at the same moment
    });
    row = await ReminderPreference.findOne({ patientRef }, "optOutToken").lean();
  }
  return `${env.frontendUrl.replace(/\/$/, "")}/stop/${row.optOutToken}`;
}

const schema = z.object({ email: z.boolean(), sms: z.boolean(), whatsapp: z.boolean() });

async function load(token) {
  const row = /^[\w-]{8,40}$/.test(String(token || "")) ? await ReminderPreference.findOne({ optOutToken: token }).lean() : null;
  const patient = row && (await Patient.findById(row.patientRef, "firstName patientId preferredLanguage").lean());
  if (!patient) throw Object.assign(new Error("This link is no longer valid"), { statusCode: 404 });
  return { row, patient };
}

const view = (row, patient) => {
  const channels = { ...DEFAULT_REMINDER_PREFERENCE.channels, ...(row.channels || {}) };
  return { firstName: patient.firstName, channels: { email: channels.email, sms: channels.sms || row.smsFallback !== false, whatsapp: channels.whatsapp } };
};

export const optOutService = {
  async get(token) {
    const { row, patient } = await load(token);
    return view(row, patient);
  },

  /** Turning SMS off here also stops SMS standing in for email. */
  async update(token, body) {
    const input = schema.parse(body || {});
    const { row, patient } = await load(token);
    const before = view(row, patient).channels;
    const set = { "channels.email": input.email, "channels.whatsapp": input.whatsapp };
    if (input.sms !== before.sms) Object.assign(set, { "channels.sms": false, smsFallback: input.sms });
    const saved = await ReminderPreference.findOneAndUpdate({ _id: row._id }, { $set: set }, { returnDocument: "after" }).lean();
    await auditService.record({ actor: null, action: "message_choices_changed_by_link", resourceType: "patient", resourceId: patient.patientId, metadata: input }).catch(() => {});
    return view(saved, patient);
  },
};
