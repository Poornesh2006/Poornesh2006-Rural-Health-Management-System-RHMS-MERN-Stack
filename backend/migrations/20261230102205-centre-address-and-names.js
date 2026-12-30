/*
 * 1. People's names in parts (title, first name, initial or family name, Tamil
 *    script) with one written format, also on the copies kept in other tables.
 * 2. The health centre's address, stored on its row in `facilities`.
 * 3. The project's name, department and team ("projectInfo" in systemsettings).
 */
import { PROJECT_INFO, PROJECT_INFO_KEY } from "../src/constants/project-info.js";
import { formatName, splitName } from "../src/utils/person-name.js";

const CENTRE = {
  name: "Primary Health Centre, Kalguddapatti",
  shortName: "PHC Kalguddapatti",
  address: { line1: "Sri Vinayaga Vidyalaya Matric School", line2: "", village: "Kalguddapatti", block: "", district: "Krishnagiri", state: "Tamil Nadu", pinCode: "", country: "India" },
  latitude: 12.3734904,
  longitude: 78.1569467,
  // The earlier numbers belonged to another place; an administrator adds the new ones under Settings.
  phone: "",
  email: "",
};

/** Tables that keep a copy of a person's name: [table, id field, name field]. */
const STAFF_COPIES = [
  ["appointments", "doctorRef", "doctorName"],
  ["queueentries", "doctorRef", "doctorName"],
  ["visits", "doctorRef", "doctorName"],
  ["prescriptions", "doctorRef", "doctorName"],
  ["labrequests", "doctorRef", "doctorName"],
  ["nextvisits", "doctorRef", "doctorName"],
  ["medicationplans", "doctorRef", "doctorName"],
  ["visit_feedback", "doctorRef", "doctorName"],
  ["healthreadings", "enteredBy", "enteredByName"],
  ["healthtrackingplans", "setBy", "setByName"],
  ["patientreports", "uploadedBy", "uploadedByName"],
  ["invoices", "createdBy", "createdByName"],
  ["message_campaigns", "createdBy", "createdByName"],
  ["households", "assignedHealthWorkerRef", "assignedHealthWorkerName"],
  ["followuptasks", "assignedUserRef", "assignedToName"],
  ["shifthandovers", "outgoingStaffRef", "outgoingStaffName"],
  ["shifthandovers", "incomingStaffRef", "incomingStaffName"],
  ["shifthandovers", "incomingStaffRef", "assignedPerson"],
];
const PATIENT_COPIES = [
  ["queueentries", "patientRef", "patientName"],
  ["invoices", "patientRef", "patientName"],
  ["reminders", "patientRef", "patientName"],
  ["followuptasks", "patientRef", "patientName"],
];

async function renameCopies(db, copies, names) {
  for (const [table, idField, nameField] of copies) {
    const writes = [...names].map(([id, name]) => ({ updateMany: { filter: { [idField]: id, [nameField]: { $nin: ["", null, name] } }, update: { $set: { [nameField]: name } } } }));
    if (writes.length) await db.collection(table).bulkWrite(writes, { ordered: false });
  }
}

/** Writes `build(row)` onto every row and returns id -> written name. */
async function renamePeople(db, table, build) {
  const names = new Map();
  const writes = [];
  for await (const row of db.collection(table).find({}, { projection: { title: 1, firstName: 1, lastName: 1, fullName: 1, role: 1, patientRef: 1 } })) {
    const set = await build(row);
    names.set(row._id, set.fullName);
    writes.push({ updateOne: { filter: { _id: row._id }, update: { $set: set } } });
  }
  if (writes.length) await db.collection(table).bulkWrite(writes, { ordered: false });
  return names;
}

const mainFacility = (db) => db.collection("facilities").findOne({ activeStatus: { $ne: false } }, { sort: { createdAt: 1 } });
const TAMIL_FIELDS = { firstNameTa: "", lastNameTa: "", fullNameTa: "" };

export const up = async (db) => {
  const patients = await renamePeople(db, "patients", (row) => ({ ...TAMIL_FIELDS, fullName: formatName(row) || row.fullName }));
  const users = await renamePeople(db, "users", async (row) => {
    const record = row.patientRef ? await db.collection("patients").findOne({ _id: row.patientRef }, { projection: { firstName: 1, lastName: 1, gender: 1 } }) : null;
    const parts = record ? { title: "", firstName: record.firstName, lastName: record.lastName } : splitName(row.fullName);
    if (row.role === "doctor") parts.title = "Dr.";
    return { ...TAMIL_FIELDS, ...parts, gender: record?.gender || "", designation: "", fullName: formatName(parts) || row.fullName };
  });
  await renameCopies(db, STAFF_COPIES, users);
  await renameCopies(db, PATIENT_COPIES, patients);
  await db.collection("users").createIndex({ fullName: 1 });

  await db.collection("facilities").updateMany({ "address.line2": { $exists: false } }, { $set: { "address.line2": "", "address.country": "India" } });
  const centre = await mainFacility(db);
  if (centre) {
    const { name, shortName, address, latitude = null, longitude = null, phone = "", email = "" } = centre;
    await db.collection("facilities").updateOne({ _id: centre._id }, { $set: { ...CENTRE, beforeAddressChange: { name, shortName, address, latitude, longitude, phone, email }, updatedAt: new Date() } });
  }

  const now = new Date();
  await db.collection("systemsettings").updateOne({ key: PROJECT_INFO_KEY }, { $setOnInsert: { value: PROJECT_INFO, updatedBy: null, createdAt: now, updatedAt: now } }, { upsert: true });
};

export const down = async (db) => {
  await db.collection("systemsettings").deleteOne({ key: PROJECT_INFO_KEY });
  const centre = await db.collection("facilities").findOne({ beforeAddressChange: { $exists: true } });
  if (centre) await db.collection("facilities").updateOne({ _id: centre._id }, { $set: centre.beforeAddressChange, $unset: { beforeAddressChange: "" } });
  await db.collection("facilities").updateMany({}, { $unset: { "address.line2": "", "address.country": "" } });

  await db.collection("users").dropIndex("fullName_1").catch(() => {});
  const longName = (row) => [row.title, row.firstName, row.lastName].filter(Boolean).join(" ") || row.fullName;
  const patients = await renamePeople(db, "patients", (row) => ({ fullName: longName(row) }));
  const users = await renamePeople(db, "users", (row) => ({ fullName: longName(row) }));
  await renameCopies(db, STAFF_COPIES, users);
  await renameCopies(db, PATIENT_COPIES, patients);
  await db.collection("patients").updateMany({}, { $unset: TAMIL_FIELDS });
  await db.collection("users").updateMany({}, { $unset: { ...TAMIL_FIELDS, title: "", firstName: "", lastName: "", gender: "", designation: "" } });
};
