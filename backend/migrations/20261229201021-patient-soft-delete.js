/*
 * Patients use the shared soft delete: adds `deletedBy` next to the existing
 * `deletedAt` (its index is in the baseline). Patients archived before this
 * only had status "archived"; they get `deletedAt` so they are hidden too.
 */
export const up = async (db) => {
  const patients = db.collection("patients");
  await patients.updateMany({ deletedAt: { $exists: false } }, { $set: { deletedAt: null } });
  await patients.updateMany({ deletedBy: { $exists: false } }, { $set: { deletedBy: null } });
  await patients.updateMany({ status: "archived", deletedAt: null }, [
    { $set: { deletedAt: { $ifNull: ["$archivedAt", "$updatedAt", "$$NOW"] }, deletedBy: "$updatedBy" } },
  ]);
};

/** Archived patients stay hidden: `deletedAt` was already part of the older schema. */
export const down = async (db) => {
  await db.collection("patients").updateMany({}, { $unset: { deletedBy: "" } });
};
