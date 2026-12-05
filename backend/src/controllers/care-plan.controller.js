import { carePlanService, computeAdherence } from "../services/care-plan.service.js";
import { patientReminderService } from "../services/patient-reminder.service.js";
import { loadOwnPatient } from "./me.controller.js";
import { apiResponse } from "../utils/api-response.js";

/** Wraps a service call so every handler has the same try/next shape. */
const handle = (message, run, status = 200) => async (request, response, next) => {
  try {
    const result = await run(request);
    response.status(status).json(apiResponse(message, result));
  } catch (error) {
    next(error);
  }
};

const patientId = (request) => request.params.patientId;

// Staff (read) ---------------------------------------------------------------
export const getCarePlan = handle("Care plan", (request) => carePlanService.getForPatient(patientId(request)));

// Doctor / admin (write) -----------------------------------------------------
export const setNextVisit = handle("Next visit saved", (request) =>
  carePlanService.setNextVisit(patientId(request), request.body, request.user),
);
export const cancelNextVisit = handle("Next visit cancelled", (request) =>
  carePlanService.cancelNextVisit(patientId(request), request.body, request.user),
);
export const addMedication = handle(
  "Medicine added",
  (request) => carePlanService.addMedication(patientId(request), request.body, request.user),
  201,
);
export const updateMedication = handle("Medicine updated", (request) =>
  carePlanService.updateMedication(patientId(request), request.params.medicationId, request.body, request.user),
);
export const stopMedication = handle("Medicine stopped", (request) =>
  carePlanService.stopMedication(patientId(request), request.params.medicationId, request.body, request.user),
);

// Patient (own record only) --------------------------------------------------
export const getMyCarePlan = handle("Your care plan", async (request) => {
  const patient = await loadOwnPatient(request);
  return carePlanService.getOwnCarePlan(patient._id);
});

export const markMyDoseTaken = handle("Dose marked as taken", async (request) => {
  const patient = await loadOwnPatient(request);
  return carePlanService.markDoseTaken(patient._id, request.params.doseId);
});

export const undoMyDoseTaken = handle("Dose unmarked", async (request) => {
  const patient = await loadOwnPatient(request);
  return carePlanService.undoDoseTaken(patient._id, request.params.doseId);
});

export const getMyDoses = handle("Your doses", async (request) => {
  const patient = await loadOwnPatient(request);
  return carePlanService.getOwnDosesForDate(patient._id, request.query.date);
});

export const getMyAdherence = handle("Your medicine record", async (request) => {
  const patient = await loadOwnPatient(request);
  return computeAdherence(patient._id, request.query.days);
});

export const getMyReminderSettings = handle("Your reminder settings", async (request) => {
  const patient = await loadOwnPatient(request);
  return patientReminderService.getSettings(patient._id, request.user.sub);
});

export const sendMyTestReminder = handle("Test reminder sent", async (request) => {
  const patient = await loadOwnPatient(request);
  return patientReminderService.sendTest(patient._id, request.user.sub);
});

export const updateMyReminderSettings = handle("Reminder settings saved", async (request) => {
  const patient = await loadOwnPatient(request);
  return patientReminderService.updateSettings(patient._id, request.user.sub, request.body);
});
