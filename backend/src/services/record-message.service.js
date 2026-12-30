import { DateTime } from "luxon";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { Notification } from "../models/notification.model.js";
import { formatDay, patientMessageService } from "./patient-message.service.js";

/* Messages about the patient's record: prescriptions, reports, receipts and the welcome message. */

/** A doctor often adds several medicines in a row: one message covers them all. */
const GROUP_MINUTES = 30;

export async function messageAboutPrescription(patientRef, doctorName) {
  const recent = await Notification.exists({ "metadata.messageCode": "prescription_added", relatedEntityId: String(patientRef), createdAt: { $gte: new Date(Date.now() - GROUP_MINUTES * 60000) } });
  if (recent) return null;
  const now = DateTime.now().setZone(CLINIC_TIMEZONE);
  return patientMessageService.sendSafely({
    patientRef,
    code: "prescription_added",
    category: "pharmacy",
    variables: (language) => ({ doctor_name: doctorName, date: formatDay(now.toJSDate(), language) }),
    relatedEntityType: "patient",
    relatedEntityId: patientRef,
    // Patients without the app have no bell entry to check, so also limit by the hour.
    dedupeKey: `prescription_added:${patientRef}:${now.toFormat("yyyy-LL-dd-HH")}`,
  });
}

export const messageAboutReport = (report) =>
  patientMessageService.sendSafely({
    patientRef: report.patientRef,
    code: "report_uploaded",
    category: "laboratory",
    variables: (language) => ({ report_name: report.title, date: formatDay(new Date(), language) }),
    relatedEntityType: "patient_report",
    relatedEntityId: report._id,
    dedupeKey: `report_uploaded:${report._id}`,
  });

export const messageWelcome = (patient) =>
  patientMessageService.sendSafely({
    patientRef: patient._id,
    code: "welcome",
    category: "system",
    relatedEntityType: "patient",
    relatedEntityId: patient._id,
    includeManagers: false,
    dedupeKey: `welcome:${patient._id}`,
  });

export const formatRupees = (paise) => `₹${new Intl.NumberFormat("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0 }).format(paise / 100)}`;

export const messageAboutPayment = (invoice, payment) =>
  patientMessageService.sendSafely({
    patientRef: invoice.patientRef,
    code: "payment_receipt",
    category: "administrative",
    variables: (language) => ({ amount: formatRupees(payment.amountPaise), receipt_number: payment.receiptNumber, date: formatDay(payment.paidAt, language) }),
    relatedEntityType: "invoice",
    relatedEntityId: invoice._id,
    dedupeKey: `payment_receipt:${payment.receiptNumber}`,
  });
