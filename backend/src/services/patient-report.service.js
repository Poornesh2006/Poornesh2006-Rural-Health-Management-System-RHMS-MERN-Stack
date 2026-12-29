import mongoose from "mongoose";
import { z } from "zod";
import { DateTime } from "luxon";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { ROLES } from "../constants/roles.js";
import { Patient } from "../models/patient.model.js";
import { PatientReport, REPORT_CATEGORIES } from "../models/patient-report.model.js";
import { messageAboutReport } from "./record-message.service.js";
import { auditService } from "./audit.service.js";

/*
 * Patient reports: upload (staff), list, view/download, delete.
 * Files are stored in GridFS; the file's real type is checked from its first
 * bytes, so a renamed .exe can't pass as a PDF.
 */

const BUCKET = "patientReports";
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: BUCKET });

/** Staff who may delete any report; others may delete only what they uploaded. */
const REPORT_MANAGERS = [ROLES.ADMIN, ROLES.DOCTOR];

function httpError(statusCode, message, field) {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (field) error.errors = [{ field, message }];
  return error;
}

/** Real file type from its "magic" first bytes. */
function sniffType(buffer) {
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  return null;
}

const EXTENSIONS = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg" };

/** Keeps a readable, safe file name with the right extension. */
function cleanFileName(original, mimeType) {
  const base = String(original || "report")
    .replace(/^.*[\\/]/, "")
    .replace(/\.[^.]*$/, "")
    .replace(/[^\p{L}\p{N} ._-]/gu, "")
    .trim()
    .slice(0, 80);
  return `${base || "report"}.${EXTENSIONS[mimeType]}`;
}

const metaSchema = z.object({
  title: z.string({ required_error: "Give the report a short title" }).trim().min(2, "Give the report a short title").max(120, "Title is too long (120 characters max)"),
  category: z.enum(REPORT_CATEGORIES, { errorMap: () => ({ message: "Choose a report type" }) }),
  reportDate: z
    .string({ required_error: "Pick the date of the report" })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the date of the report")
    .refine((value) => DateTime.fromISO(value).isValid, "Pick a valid date")
    .refine((value) => value <= DateTime.now().setZone(CLINIC_TIMEZONE).toISODate(), "The report date can't be in the future")
    .refine((value) => value >= "1950-01-01", "The report date is too far in the past"),
  notes: z.string().trim().max(1000, "Notes are too long (1000 characters max)").optional().default(""),
});

function toView(report, user) {
  return {
    id: String(report._id),
    title: report.title,
    category: report.category,
    reportDate: report.reportDate,
    notes: report.notes,
    fileName: report.fileName,
    mimeType: report.mimeType,
    size: report.size,
    uploadedByName: report.uploadedByName,
    uploadedAt: report.createdAt,
    // Only staff see who can delete; patients never can.
    canDelete: Boolean(user && user.role !== ROLES.PATIENT && (REPORT_MANAGERS.includes(user.role) || String(report.uploadedBy) === user.sub)),
  };
}

async function findPatient(patientId) {
  const patient = await Patient.findOne({ patientId, deletedAt: null }, "patientId fullName").lean();
  if (!patient) throw httpError(404, "Patient not found");
  return patient;
}

async function findReport(patientRef, reportId) {
  if (!mongoose.isValidObjectId(reportId)) throw httpError(404, "Report not found");
  const report = await PatientReport.findOne({ _id: reportId, patientRef }).lean();
  if (!report) throw httpError(404, "Report not found");
  return report;
}

export const patientReportService = {
  async list(patientRef, user, { category } = {}) {
    const filter = { patientRef };
    if (category && REPORT_CATEGORIES.includes(category)) filter.category = category;
    const reports = await PatientReport.find(filter).sort({ reportDate: -1, createdAt: -1 }).limit(200).lean();
    return reports.map((report) => toView(report, user));
  },

  async listForStaff(patientId, user, query) {
    const patient = await findPatient(patientId);
    return this.list(patient._id, user, query);
  },

  async upload(patientId, user, body, file, { silent = false } = {}) {
    const patient = await findPatient(patientId);
    // Check the details and the file together so every problem is reported at once.
    const parsed = metaSchema.safeParse(body || {});
    const errors = parsed.success ? [] : parsed.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
    const mimeType = file?.buffer?.length ? sniffType(file.buffer) : null;
    if (!file?.buffer?.length) errors.push({ field: "file", message: "Choose a file to upload" });
    else if (!mimeType) errors.push({ field: "file", message: "Only PDF, JPG and PNG files can be uploaded" });
    if (errors.length) {
      const onlyBadType = errors.length === 1 && file?.buffer?.length && !mimeType;
      const error = httpError(onlyBadType ? 415 : 400, onlyBadType ? errors[0].message : "Please check the highlighted fields");
      error.errors = errors;
      throw error;
    }
    const input = parsed.data;

    const fileName = cleanFileName(file.originalname, mimeType);
    const fileId = new mongoose.Types.ObjectId();
    await new Promise((resolve, reject) => {
      const stream = bucket().openUploadStreamWithId(fileId, fileName, { metadata: { patientId: patient.patientId, contentType: mimeType } });
      stream.once("finish", resolve);
      stream.once("error", reject);
      stream.end(file.buffer);
    });

    try {
      const report = await PatientReport.create({
        ...input,
        patientRef: patient._id,
        patientId: patient.patientId,
        fileId,
        fileName,
        mimeType,
        size: file.buffer.length,
        uploadedBy: user.sub,
        uploadedByName: user.fullName || "",
        uploadedByRole: user.role,
      });
      await auditService.record({
        actor: user,
        action: "patient_report_uploaded",
        resourceType: "patient_report",
        resourceId: String(report._id),
        metadata: { patientId: patient.patientId, title: report.title, size: report.size },
      });
      if (!silent) await messageAboutReport(report);
      return toView(report.toObject(), user);
    } catch (error) {
      await bucket().delete(fileId).catch(() => {}); // don't leave an orphan file
      throw error;
    }
  },

  async remove(patientId, reportId, user) {
    const patient = await findPatient(patientId);
    const report = await findReport(patient._id, reportId);
    if (!REPORT_MANAGERS.includes(user.role) && String(report.uploadedBy) !== user.sub) {
      throw httpError(403, "Only a doctor, an admin or the person who uploaded it can delete this report");
    }
    // Soft delete: the report and its file are kept (medical record) but hidden.
    await PatientReport.softDeleteOne({ _id: report._id }, user.sub);
    await auditService.record({
      actor: user,
      action: "patient_report_deleted",
      resourceType: "patient_report",
      resourceId: String(report._id),
      metadata: { patientId: patient.patientId, title: report.title, fileName: report.fileName },
    });
    return { id: String(report._id), deleted: true };
  },

  async openForStaff(patientId, reportId) {
    const patient = await findPatient(patientId);
    return findReport(patient._id, reportId);
  },

  async openForPatient(patientRef, reportId) {
    return findReport(patientRef, reportId);
  },

  /** Streams the file to the response (inline to view, or as a download). */
  stream(report, response, { download = false } = {}) {
    const disposition = download ? "attachment" : "inline";
    response.setHeader("Content-Type", report.mimeType);
    response.setHeader("Content-Length", report.size);
    response.setHeader("Content-Disposition", `${disposition}; filename*=UTF-8''${encodeURIComponent(report.fileName)}`);
    response.setHeader("Cache-Control", "private, no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    const source = bucket().openDownloadStream(report.fileId);
    source.once("error", (error) => {
      if (!response.headersSent) {
        ["Content-Disposition", "Content-Length", "Content-Type"].forEach((name) => response.removeHeader(name));
        response.status(404).json({ success: false, message: "The file for this report is missing" });
      } else {
        response.destroy(error);
      }
    });
    source.pipe(response);
  },
};
