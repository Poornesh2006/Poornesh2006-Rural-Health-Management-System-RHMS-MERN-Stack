/*
 * Tables for messaging (queue + log, announcements, one-time codes, blocked
 * contacts), billing and visit feedback; new patient and reminder settings;
 * and the starting wording of every automatic message.
 */
import { templateRows } from "../src/constants/message-templates.js";

const TABLES = {
  message_logs: [
    [{ status: 1, nextAttemptAt: 1 }],
    [{ createdAt: -1 }],
    [{ channel: 1, status: 1, createdAt: -1 }],
    [{ patientRef: 1, createdAt: -1 }],
    [{ campaignRef: 1, status: 1 }],
    [{ providerMessageId: 1 }],
    [{ dedupeKey: 1 }, { unique: true, sparse: true }],
  ],
  message_campaigns: [[{ status: 1, scheduledFor: 1 }], [{ createdAt: -1 }]],
  otp_codes: [[{ identifierHash: 1, purpose: 1, createdAt: -1 }], [{ expiresAt: 1 }, { expireAfterSeconds: 3600 }]],
  contact_blocks: [[{ address: 1 }, { unique: true }]],
  invoices: [
    [{ invoiceNumber: 1 }, { unique: true }],
    [{ deletedAt: 1 }],
    [{ patientRef: 1, issuedAt: -1 }],
    [{ status: 1, issuedAt: -1 }],
    [{ issuedAt: -1 }],
    [{ visitRef: 1 }],
  ],
  service_prices: [[{ name: 1 }, { unique: true }]],
  visit_feedback: [[{ visitRef: 1 }, { unique: true }], [{ createdAt: -1 }], [{ doctorRef: 1, createdAt: -1 }]],
};

const PATIENT_FIELDS = { emergencyContactName: "", emergencyContactRelation: "", preferredLanguage: "en" };
const PREFERENCE_FIELDS = { appointmentMessages: true, recordUpdates: true, greetings: true, yearlyCheckup: true, announcements: true, smsFallback: true };

export const up = async (db) => {
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
  for (const [name, indexes] of Object.entries(TABLES)) {
    if (!existing.has(name)) await db.createCollection(name);
    for (const [key, options = {}] of indexes) await db.collection(name).createIndex(key, options);
  }
  await db.collection("reminderpreferences").createIndex({ optOutToken: 1 }, { unique: true, sparse: true });

  for (const [field, value] of Object.entries(PATIENT_FIELDS)) {
    await db.collection("patients").updateMany({ [field]: { $exists: false } }, { $set: { [field]: value } });
  }
  for (const [field, value] of Object.entries(PREFERENCE_FIELDS)) {
    await db.collection("reminderpreferences").updateMany({ [field]: { $exists: false } }, { $set: { [field]: value } });
  }
  await db.collection("facilities").updateMany({ upiId: { $exists: false } }, { $set: { upiId: "" } });

  // Wording already in the table (edited by an admin) is kept.
  const now = new Date();
  for (const row of templateRows()) {
    const { templateCode, channel, language, ...rest } = row;
    await db.collection("notificationtemplates").updateOne(
      { templateCode, channel, language },
      { $setOnInsert: { ...rest, updatedBy: null, createdAt: now, updatedAt: now } },
      { upsert: true },
    );
  }
};

export const down = async (db) => {
  for (const name of Object.keys(TABLES)) await db.collection(name).drop().catch(() => {});
  await db.collection("reminderpreferences").dropIndex("optOutToken_1").catch(() => {});
  const unset = (fields) => ({ $unset: Object.fromEntries(Object.keys(fields).map((name) => [name, ""])) });
  await db.collection("patients").updateMany({}, unset(PATIENT_FIELDS));
  await db.collection("reminderpreferences").updateMany({}, unset({ ...PREFERENCE_FIELDS, optOutToken: "" }));
  await db.collection("facilities").updateMany({}, unset({ upiId: "" }));
  const codes = [...new Set(templateRows().map((row) => row.templateCode))];
  await db.collection("notificationtemplates").deleteMany({ templateCode: { $in: codes } });
};
