import { patientAccountService } from "../services/patient-account.service.js";
import { apiResponse } from "../utils/api-response.js";

export async function getPatientAccount(request, response, next) {
  try {
    const result = await patientAccountService.getStatus(request.params.patientId);
    response.json(apiResponse("Patient app login status", result));
  } catch (error) {
    next(error);
  }
}

export async function createPatientAccount(request, response, next) {
  try {
    const result = await patientAccountService.createAccount(request.params.patientId, request.body, request.user);
    response.status(201).json(apiResponse("Patient app login created", result));
  } catch (error) {
    next(error);
  }
}

export async function resetPatientAccountPassword(request, response, next) {
  try {
    const result = await patientAccountService.resetPassword(request.params.patientId, request.user);
    response.json(apiResponse("Temporary password created", result));
  } catch (error) {
    next(error);
  }
}

export async function setPatientAccountActive(request, response, next) {
  try {
    const isActive = request.path.endsWith("/enable");
    const result = await patientAccountService.setActive(request.params.patientId, isActive, request.user);
    response.json(apiResponse(isActive ? "Patient app login enabled" : "Patient app login disabled", result));
  } catch (error) {
    next(error);
  }
}
