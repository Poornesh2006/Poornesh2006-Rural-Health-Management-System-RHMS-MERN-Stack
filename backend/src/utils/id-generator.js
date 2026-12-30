/*
 * Human-readable record numbers, counted in the `counters` collection.
 * Each sequence restarts at 1 every year. The increment is atomic, so numbers
 * never repeat, even with several servers.
 *
 * The increment is deliberately not part of a caller's transaction: that would
 * make parallel requests conflict on the counter. If the caller's save fails,
 * its number is skipped.
 *
 * `date` is the day shown in the number (clinic time); the default is now.
 */
import { randomBytes } from "node:crypto";
import { DateTime } from "luxon";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { Counter } from "../models/counter.model.js";

async function nextNumber(prefix, year) {
  const counter = await Counter.findOneAndUpdate({ _id: `${prefix}-${year}` }, { $inc: { value: 1 } }, { upsert: true, returnDocument: "after" }).lean();
  return String(counter.value).padStart(6, "0");
}

async function buildStampedId(prefix, date = new Date()) {
  const day = DateTime.fromJSDate(date, { zone: CLINIC_TIMEZONE });
  return `${prefix}-${day.toFormat("yyyyLLdd")}-${await nextNumber(prefix, day.year)}`;
}

/** e.g. RPHC-PAT-2026-000184 */
export async function generatePatientId(date = new Date()) {
  const { year } = DateTime.fromJSDate(date, { zone: CLINIC_TIMEZONE });
  return `RPHC-PAT-${year}-${await nextNumber("RPHC-PAT", year)}`;
}

/** e.g. VIS-20261230-000260 (the number counts through the year, not the day) */
export const generateVisitId = (date) => buildStampedId("VIS", date);
export const generateAppointmentNumber = (date) => buildStampedId("APT", date);
export const generatePrescriptionNumber = (date) => buildStampedId("RX", date);
export const generateLabRequestNumber = (date) => buildStampedId("LAB", date);
export const generateSampleId = (date) => buildStampedId("SMP", date);
export const generateCertificateNumber = (date) => buildStampedId("VAC", date);
export const generateMedicineCode = (date) => buildStampedId("MED", date);
export const generateSupplierCode = (date) => buildStampedId("SUP", date);
export const generateVaccineCode = (date) => buildStampedId("VAX", date);
/** Bills and receipts are numbered without gaps in the date part, e.g. BILL-20261230-000012 */
export const generateInvoiceNumber = (date) => buildStampedId("BILL", date);
export const generateReceiptNumber = (date) => buildStampedId("RCPT", date);
export const generateAuditId = (prefix = "AUD", date = undefined) => buildStampedId(prefix, date);

/** Token for public links: random, so nobody can guess another document's link. */
export function generatePublicToken(prefix) {
  return `${prefix}-${randomBytes(16).toString("hex")}`;
}
