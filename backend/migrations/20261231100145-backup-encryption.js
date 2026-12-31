/*
 * Backups are now really locked and cover the whole database.
 * The ones made before were only written in another form, with the key inside,
 * but their rows said "encrypted". They are marked as what they are.
 */
export const up = (db) =>
  db.collection("backupjobs").updateMany({ fileVersion: { $exists: false } }, { $set: { fileVersion: 1, encrypted: false, collectionCount: 0, recordCount: 0 } });

export const down = async (db) => {
  await db.collection("backupjobs").updateMany({ fileVersion: 1 }, { $set: { encrypted: true } });
  await db.collection("backupjobs").updateMany({}, { $unset: { fileVersion: "", collectionCount: "", recordCount: "" } });
};
