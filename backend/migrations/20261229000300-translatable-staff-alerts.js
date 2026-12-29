/*
 * Staff alerts become translatable: notifications gain titleKey, messageKey
 * and vars. Existing alerts get a titleKey from their English title, so they
 * show in Tamil for Tamil readers too (their message text stays as written).
 */
const TITLE_KEYS = {
  "Appointment created": "staffAlert.appointmentCreated.title",
  "Sample recollection required": "staffAlert.recollection.title",
  "Critical lab result": "staffAlert.criticalResult.title",
  "Lab result completed": "staffAlert.resultReady.title",
  "Prescription completed": "staffAlert.dispensed.title",
  "Prescription partially dispensed": "staffAlert.partlyDispensed.title",
  "Substitution approval required": "staffAlert.substitution.title",
  "Patient checked in": "staffAlert.checkedIn.title",
  "Vaccination administered": "staffAlert.vaccinated.title",
  "New booking from the patient app": "staffAlert.patientBooked.title",
  "Appointment cancelled by patient": "staffAlert.patientCancelled.title",
};

export const up = async (db) => {
  const notifications = db.collection("notifications");
  await notifications.updateMany({ titleKey: { $exists: false } }, { $set: { titleKey: "", messageKey: "", vars: {} } });
  for (const [title, key] of Object.entries(TITLE_KEYS)) {
    await notifications.updateMany({ title, titleKey: "" }, { $set: { titleKey: key } });
  }
};

export const down = async (db) => {
  await db.collection("notifications").updateMany({}, { $unset: { titleKey: "", messageKey: "", vars: "" } });
};
