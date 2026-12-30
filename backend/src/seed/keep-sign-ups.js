/*
 * For `db:seed -- --reset --keep-sign-ups`: people who made their own account
 * keep it, with their upcoming visits, choices and messages, while the rest
 * of the data is built again. Record numbers go on from where they were, so
 * nobody's patient ID changes.
 */
import { Appointment } from "../models/appointment.model.js";
import { copyName } from "../utils/person-name.js";
import { Patient } from "../models/patient.model.js";
import { STAFF } from "./people.js";

const byPatient = (field) => (ids) => ({ [field]: { $in: ids } });
const OWN = {
  users: byPatient("patientRef"),
  patients: byPatient("_id"),
  appointments: byPatient("patientRef"),
  reminders: byPatient("patientRef"),
  reminderpreferences: byPatient("patientRef"),
  notificationpreferences: byPatient("patient"),
  notifications: byPatient("recipientPatient"),
  message_logs: byPatient("patientRef"),
  consents: byPatient("patient"),
};

/** Reads everything that must survive. Call before clearing. */
export async function readSignUps(db) {
  const people = await db.collection("patients").find({ registeredBy: "self", deletedAt: null }, { projection: { _id: 1 } }).toArray();
  const ids = people.map((row) => row._id);
  const logins = await db.collection("users").find({ patientRef: { $in: ids } }, { projection: { _id: 1 } }).toArray();
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
  const rows = {};
  for (const [name, filter] of Object.entries(OWN)) if (existing.has(name)) rows[name] = await db.collection(name).find(filter(ids)).toArray();
  const byUser = { user: { $in: logins.map((row) => row._id) } };
  for (const name of ["pushsubscriptions", "user_settings"]) rows[name] = await db.collection(name).find(byUser).toArray();
  // Versions the administrator added in Settings.
  if (existing.has("app_releases")) rows.app_releases = await db.collection("app_releases").find().toArray();
  const blocks = await db.collection("contact_blocks").find().toArray();
  return { people: ids.length, blocks, rows, counters: await db.collection("counters").find().toArray() };
}

/** Numbers go on from here. Call right after clearing. */
export async function restoreCounters(db, { counters }) {
  if (counters.length) await db.collection("counters").insertMany(counters);
}

/** Puts the accounts back, connected to the new clinic and doctors. Call before visits are built. */
export async function restoreSignUps(db, { rows }, { organization, facilities, staff }) {
  const connect = (row) => ({
    ...row,
    ...("organizationRef" in row ? { organizationRef: organization._id } : {}),
    ...("facilityRef" in row ? { facilityRef: facilities.main._id } : {}),
    ...("homeFacilityRef" in row ? { homeFacilityRef: facilities.main._id } : {}),
    ...("primaryFacilityRef" in row ? { primaryFacilityRef: facilities.main._id } : {}),
  });
  for (const [name, list] of Object.entries(rows)) {
    const ready = [];
    for (const row of list) {
      const next = connect(row);
      if (name === "appointments" && row.doctorRef) {
        // The same doctor by a word of their name, otherwise another doctor of that department.
        const words = String(row.doctorName || "").split(/[\s.]+/).filter((word) => word.length > 2);
        const sameDepartment = STAFF.filter((item) => item.schedule?.department === row.department).map((item) => staff[item.key]);
        const doctor = sameDepartment.find((user) => words.some((word) => user.firstName.includes(word))) || sameDepartment[0];
        if (!doctor) throw new Error(`No doctor to take over appointment ${row.appointmentNumber}`);
        Object.assign(next, { doctorRef: doctor._id, doctorName: doctor.fullName, tokenRef: null, queueEntryRef: null });
        if (row.slotKey) next.slotKey = row.slotKey.replace(/^[^|]+/, String(doctor._id));
      }
      ready.push(next);
    }
    if (ready.length) await db.collection(name).insertMany(ready);
  }
  // Names are copied into other rows; bring those in line with the record.
  for (const patient of await Patient.find({ _id: { $in: (rows.patients || []).map((row) => row._id) } })) {
    await db.collection("users").updateMany({ patientRef: patient._id }, { $set: copyName({}, patient) });
  }
}

/** Times already promised to these people: "doctorId|date|time" and "patientId|date". */
export async function promisedSlots() {
  const kept = await Appointment.find({ slotKey: { $exists: true } }, "slotKey").lean();
  return new Set(kept.map((row) => row.slotKey));
}

/** "Do not message" choices are a promise, so all of them stay. Call last. */
export async function restoreBlocks(db, { blocks }) {
  for (const { _id, ...block } of blocks) await db.collection("contact_blocks").updateOne({ address: block.address }, { $setOnInsert: block }, { upsert: true });
}
