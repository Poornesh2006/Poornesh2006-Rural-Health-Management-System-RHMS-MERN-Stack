import { doctorProfileService } from "../services/doctor-profile.service.js";
import { doctorScheduleService } from "../services/doctor-schedule.service.js";
import { apiResponse } from "../utils/api-response.js";

export async function upsertDoctorSchedule(request, response, next) {
  try {
    const schedule = await doctorScheduleService.upsertSchedule(request.body);
    response.json(apiResponse("Doctor schedule saved successfully", schedule));
  } catch (error) {
    next(error);
  }
}

export async function getAvailableSlots(request, response, next) {
  try {
    const slots = await doctorScheduleService.getAvailableSlots(request.query);
    response.json(apiResponse("Available slots fetched successfully", slots));
  } catch (error) {
    next(error);
  }
}

export async function getDoctorDay(request, response, next) {
  try {
    response.json(apiResponse("Doctor's day", await doctorScheduleService.getDay(request.query)));
  } catch (error) {
    next(error);
  }
}

export async function listBookableDoctors(_request, response, next) {
  try {
    response.json(apiResponse("Doctors", await doctorScheduleService.listBookableDoctors()));
  } catch (error) {
    next(error);
  }
}

/* Doctor profiles: a doctor edits their own; an admin can edit any doctor's. */
export async function getMyDoctorProfile(request, response, next) {
  try {
    response.json(apiResponse("Doctor profile", await doctorProfileService.get(request.user.sub)));
  } catch (error) {
    next(error);
  }
}

export async function updateMyDoctorProfile(request, response, next) {
  try {
    response.json(apiResponse("Doctor profile saved", await doctorProfileService.update(request.user.sub, request.body, request.user)));
  } catch (error) {
    next(error);
  }
}

export async function getDoctorProfile(request, response, next) {
  try {
    response.json(apiResponse("Doctor profile", await doctorProfileService.get(request.params.doctorId)));
  } catch (error) {
    next(error);
  }
}

export async function updateDoctorProfile(request, response, next) {
  try {
    response.json(apiResponse("Doctor profile saved", await doctorProfileService.update(request.params.doctorId, request.body, request.user)));
  } catch (error) {
    next(error);
  }
}
