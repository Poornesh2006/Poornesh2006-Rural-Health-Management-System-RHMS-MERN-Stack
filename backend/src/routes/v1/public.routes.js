import { createHash, timingSafeEqual } from "node:crypto";
import express, { Router } from "express";
import { env } from "../../config/env.js";
import { createRateLimiter } from "../../middlewares/rate-limit.js";
import { Facility } from "../../models/facility.model.js";
import { appReleaseService } from "../../services/app-release.service.js";
import { getClinicInfo } from "../../services/clinic-info.service.js";
import { doctorScheduleService } from "../../services/doctor-schedule.service.js";
import { jobsService } from "../../services/jobs.service.js";
import { messageWebhookService } from "../../services/message-webhook.service.js";
import { getProjectInfo } from "../../services/project-info.service.js";
import { optOutService } from "../../services/opt-out.service.js";
import { codeChannels } from "../../services/otp.service.js";
import { handle } from "../../utils/handle.js";

const notFound = () => Object.assign(new Error("Not found"), { statusCode: 404 });
const digest = (value) => createHash("sha256").update(String(value)).digest();
const secretMatches = (given, expected) => Boolean(expected) && timingSafeEqual(digest(given), digest(expected));

/* ---- Open to everyone: the landing page and the "stop messages" page ---- */
export const publicRouter = Router();

const optOutLimit = createRateLimiter({ name: "opt-out", limit: 30, windowMs: 15 * 60 * 1000, key: (request) => request.ip });

publicRouter.get(
  "/clinic",
  handle("Clinic", async () => {
    const [clinic, facility, doctors, project] = await Promise.all([
      getClinicInfo(),
      Facility.findOne({ activeStatus: { $ne: false } }, "departments services").sort({ createdAt: 1 }).lean(),
      doctorScheduleService.listBookableDoctors(),
      getProjectInfo(),
    ]);
    const { name, address, mapQuery, contactPhone, contactEmail, workingHours, latitude, longitude } = clinic;
    return {
      clinic: { name, address, mapQuery, contactPhone, contactEmail, workingHours, latitude, longitude, departments: facility?.departments || [], services: facility?.services || [] },
      doctors: doctors.map((doctor) => ({
        id: doctor.id,
        name: doctor.name,
        nameTa: doctor.nameTa,
        avatarUrl: doctor.avatarUrl,
        department: doctor.department,
        room: doctor.room,
        breaks: doctor.breaks,
        workingDays: doctor.workingDays,
        hours: doctor.hours,
        qualification: doctor.profile?.qualification || "",
        specialization: doctor.profile?.specialization || "",
        languages: doctor.profile?.languages || [],
        experienceYears: doctor.profile?.experienceYears ?? null,
        bio: doctor.profile?.bio || "",
      })),
      project,
      codes: codeChannels(),
    };
  }),
);
publicRouter.get("/app-releases", handle("Newest app versions", () => appReleaseService.latest()));
publicRouter.get("/message-choices/:token", optOutLimit, handle("Your message choices", (request) => optOutService.get(request.params.token)));
publicRouter.put("/message-choices/:token", optOutLimit, handle("Saved", (request) => optOutService.update(request.params.token, request.body)));

/* ---- Delivery reports from email / SMS / WhatsApp providers ---- */
export const webhookRouter = Router();
webhookRouter.use(express.urlencoded({ extended: false, limit: "1mb" }));

function checkWebhook(request, _response, next) {
  const { provider, secret } = request.params;
  next(messageWebhookService.supports(provider) && secretMatches(secret, env.messageWebhookSecret) ? undefined : notFound());
}

webhookRouter.post("/messages/:provider/:secret", checkWebhook, handle("Received", (request) => messageWebhookService.handle(request.params.provider, request.body)));
// Meta checks the address once by asking us to repeat a number.
webhookRouter.get("/messages/:provider/:secret", checkWebhook, (request, response) => {
  response.type("text/plain").send(String(request.query["hub.challenge"] || "").replace(/\D/g, ""));
});

/* ---- Wakes a sleeping free server and runs one round of jobs ---- */
export const jobsRouter = Router();

function checkJobsSecret(request, _response, next) {
  next(secretMatches(request.get("x-jobs-secret") || "", env.jobsSecret) ? undefined : notFound());
}
jobsRouter.post("/tick", checkJobsSecret, handle("Jobs ran", () => jobsService.runAll()));
