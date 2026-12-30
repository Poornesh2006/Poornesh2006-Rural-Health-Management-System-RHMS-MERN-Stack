/*
 * Soft delete for medical records and user accounts.
 * Adds an index on `deletedAt` (every normal query filters on it) and fills
 * `deletedAt: null` / `deletedBy: null` on existing rows so the fields exist.
 * Also retires the internal "seed" value of health_readings.source.
 */
const COLLECTIONS = [
  "appointments", "dispensingrecords", "familylinks", "followuptasks", "healthreadings", "households",
  "labrequests", "labresults", "medicationplans", "nextvisits", "patientreports", "prescriptions",
  "referrals", "vaccinationrecords", "visits", "users",
];

export const up = async (db) => {
  for (const name of COLLECTIONS) {
    await db.collection(name).updateMany({ deletedAt: { $exists: false } }, { $set: { deletedAt: null, deletedBy: null } });
    await db.collection(name).createIndex({ deletedAt: 1 });
  }
  await db.collection("healthreadings").updateMany({ source: "seed" }, { $set: { source: "patient" } });
};

export const down = async (db) => {
  for (const name of COLLECTIONS) {
    await db.collection(name).dropIndex({ deletedAt: 1 }).catch(() => {});
    await db.collection(name).updateMany({ deletedAt: null }, { $unset: { deletedAt: "", deletedBy: "" } });
  }
};
