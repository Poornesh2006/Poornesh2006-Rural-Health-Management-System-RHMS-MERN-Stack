import { dashboardService } from "../services/dashboard.service.js";
import { doctorDashboardService } from "../services/doctor-dashboard.service.js";
import { apiResponse } from "../utils/api-response.js";

export async function getDashboardSummary(_request, response, next) {
  try {
    const summary = await dashboardService.getSummary();
    response.json(apiResponse("Dashboard summary fetched successfully", summary));
  } catch (error) {
    next(error);
  }
}

/** Doctor's day: today's appointments, follow-ups, missed visits, missed doses. */
export async function getDoctorDashboard(request, response, next) {
  try {
    const data = await doctorDashboardService.get(request.user, request.query);
    response.json(apiResponse("Doctor dashboard", data));
  } catch (error) {
    next(error);
  }
}
