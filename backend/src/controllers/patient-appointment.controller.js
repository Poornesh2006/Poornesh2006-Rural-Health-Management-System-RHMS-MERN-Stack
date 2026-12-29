import { loadOwnPatient } from "./me.controller.js";
import { patientAppointmentService } from "../services/patient-appointment.service.js";
import { apiResponse } from "../utils/api-response.js";

const handle = (message, run, status = 200) => async (request, response, next) => {
  try {
    const patient = await loadOwnPatient(request);
    response.status(status).json(apiResponse(message, await run(patient, request)));
  } catch (error) {
    next(error);
  }
};

export const listMyAppointments = handle("Your appointments", (patient) => patientAppointmentService.list(patient));
export const bookMyAppointment = handle(
  "Appointment booked",
  (patient, request) => patientAppointmentService.book(patient, request.user, request.body),
  201,
);
export const cancelMyAppointment = handle("Appointment cancelled", (patient, request) =>
  patientAppointmentService.cancel(patient, request.user, request.params.appointmentId, request.body),
);
