import { loadOwnPatient } from "./me.controller.js";
import { healthTrackingService } from "../services/health-tracking.service.js";
import { apiResponse } from "../utils/api-response.js";

/*
 * Health tracking endpoints.
 *   Patient app (/me/health...): the patient comes from the login (or an
 *   approved family link via X-Patient-Id), never from the URL.
 *   Staff (/patients/:patientId/health...): any staff may view and add a
 *   reading taken at the clinic; doctors/admins set the tracking plan.
 */

const handle = (message, run, status = 200) => async (request, response, next) => {
  try {
    response.status(status).json(apiResponse(message, await run(request)));
  } catch (error) {
    next(error);
  }
};

const ownPatient = (request) => loadOwnPatient(request);
const staffPatient = (request) => healthTrackingService.findPatientById(request.params.patientId);

// Patient app
export const getMyHealth = handle("Your health readings", async (request) =>
  healthTrackingService.overview(await ownPatient(request), request.user, request.query),
);
export const addMyReading = handle(
  "Reading saved",
  async (request) =>
    healthTrackingService.addReading(await ownPatient(request), request.user, request.body, request.patientContext?.viaFamily ? "family" : "patient"),
  201,
);
export const removeMyReading = handle("Reading removed", async (request) =>
  healthTrackingService.removeReading(await ownPatient(request), request.params.readingId, request.user),
);

// Staff
export const getPatientHealth = handle("Health readings", async (request) =>
  healthTrackingService.overview(await staffPatient(request), request.user, request.query),
);
export const addPatientReading = handle(
  "Reading saved",
  async (request) => healthTrackingService.addReading(await staffPatient(request), request.user, request.body, "staff"),
  201,
);
export const removePatientReading = handle("Reading removed", async (request) =>
  healthTrackingService.removeReading(await staffPatient(request), request.params.readingId, request.user),
);
export const setHealthPlan = handle("Tracking plan saved", async (request) =>
  healthTrackingService.setPlan(await staffPatient(request), request.user, request.body),
);
export const stopHealthPlan = handle("Tracking plan stopped", async (request) =>
  healthTrackingService.stopPlan(await staffPatient(request), request.user),
);
