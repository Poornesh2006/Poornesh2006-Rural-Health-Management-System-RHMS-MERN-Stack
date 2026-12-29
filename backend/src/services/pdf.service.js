import path from "node:path";
import { fileURLToPath } from "node:url";
import { DateTime } from "luxon";
import PDFDocument from "pdfkit";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { getClinicInfo } from "./clinic-info.service.js";
import { formatRupees } from "./record-message.service.js";

/*
 * Printable documents: receipts and prescriptions, on A4 with the clinic's
 * name on top. The embedded font covers English, Tamil and the rupee sign.
 */

const fontsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../assets/fonts");
const COLOURS = { primary: "#0f766e", text: "#0f172a", soft: "#475569", line: "#d5dde2", band: "#f1f5f6" };
const LEFT = 48;
const RIGHT = 547; // A4 is 595 points wide
const WIDTH = RIGHT - LEFT;

export const formatDate = (value) => DateTime.fromJSDate(new Date(value)).setZone(CLINIC_TIMEZONE).toFormat("d LLL yyyy");

/** Runs `draw(doc, helpers)` on a page with the clinic header and returns the PDF. */
async function createPdf(title, draw) {
  const clinic = await getClinicInfo();
  const doc = new PDFDocument({ size: "A4", margins: { top: 48, bottom: 56, left: LEFT, right: 48 }, bufferPages: true, info: { Title: title, Author: clinic.name } });
  doc.registerFont("body", path.join(fontsDir, "NotoSansTamil_400Regular.ttf"));
  doc.registerFont("bold", path.join(fontsDir, "NotoSansTamil_700Bold.ttf"));
  const chunks = [];
  const finished = new Promise((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  doc.font("bold").fontSize(16).fillColor(COLOURS.primary).text(clinic.name, LEFT, 48, { width: WIDTH });
  doc.font("body").fontSize(9).fillColor(COLOURS.soft);
  if (clinic.address) doc.text(clinic.address, { width: WIDTH });
  const contact = [clinic.contactPhone && `Phone: ${clinic.contactPhone}`, clinic.contactEmail].filter(Boolean).join("   ");
  if (contact) doc.text(contact, { width: WIDTH });
  doc.moveDown(0.6);
  rule(doc);
  doc.moveDown(0.8);
  doc.font("bold").fontSize(14).fillColor(COLOURS.text).text(title, LEFT, doc.y, { width: WIDTH });
  doc.moveDown(0.5);

  await draw(doc);

  // Page numbers, once the number of pages is known.
  const { count } = doc.bufferedPageRange();
  for (let page = 0; page < count; page += 1) {
    doc.switchToPage(page);
    doc.page.margins.bottom = 0; // writing in the footer must not add a page
    doc.font("body").fontSize(8).fillColor(COLOURS.soft).text(`Page ${page + 1} of ${count}`, LEFT, 800, { width: WIDTH, align: "right", lineBreak: false });
  }
  doc.end();
  return finished;
}

function rule(doc) {
  doc.moveTo(LEFT, doc.y).lineTo(RIGHT, doc.y).lineWidth(0.7).strokeColor(COLOURS.line).stroke();
}

/** "Label  value" pairs in two columns. */
function facts(doc, pairs) {
  const rows = pairs.filter(([, value]) => value);
  for (let index = 0; index < rows.length; index += 2) {
    const top = doc.y;
    let bottom = top;
    rows.slice(index, index + 2).forEach(([label, value], column) => {
      const x = LEFT + column * (WIDTH / 2);
      doc.font("body").fontSize(8.5).fillColor(COLOURS.soft).text(label, x, top, { width: WIDTH / 2 - 12 });
      doc.font("bold").fontSize(10).fillColor(COLOURS.text).text(String(value), x, doc.y, { width: WIDTH / 2 - 12 });
      bottom = Math.max(bottom, doc.y);
    });
    doc.y = bottom + 6;
  }
  doc.x = LEFT;
}

/** A table whose rows grow with their text and continue on the next page. */
function table(doc, columns, rows) {
  const drawRow = (cells, { header = false } = {}) => {
    doc.font(header ? "bold" : "body").fontSize(header ? 8.5 : 9.5);
    const heights = cells.map((cell, index) => doc.heightOfString(String(cell || " "), { width: columns[index].width - 10 }));
    const height = Math.max(...heights) + 10;
    if (doc.y + height > 770) {
      doc.addPage();
      if (!header) drawRow(columns.map((column) => column.label), { header: true });
    }
    const top = doc.y;
    if (header) doc.rect(LEFT, top, WIDTH, height).fill(COLOURS.band);
    let x = LEFT;
    doc.font(header ? "bold" : "body").fontSize(header ? 8.5 : 9.5).fillColor(header ? COLOURS.soft : COLOURS.text);
    cells.forEach((cell, index) => {
      doc.text(String(cell ?? ""), x + 5, top + 5, { width: columns[index].width - 10, align: columns[index].align || "left" });
      x += columns[index].width;
    });
    doc.y = top + height;
    doc.x = LEFT;
    rule(doc);
  };
  drawRow(columns.map((column) => column.label), { header: true });
  rows.forEach((cells) => drawRow(cells));
  doc.moveDown(0.8);
}

function totalLine(doc, label, value, bold = false) {
  const top = doc.y;
  doc.font(bold ? "bold" : "body").fontSize(bold ? 11 : 10).fillColor(COLOURS.text);
  doc.text(label, LEFT + 260, top, { width: 130 });
  doc.text(value, LEFT + 390, top, { width: WIDTH - 395, align: "right" });
  doc.moveDown(0.25);
  doc.x = LEFT;
}

const METHOD = { cash: "Cash", upi: "UPI", card: "Card", insurance: "Insurance" };

export const pdfService = {
  /** A bill, or a receipt once something has been paid. */
  receipt(invoice) {
    const title = invoice.paidPaise ? "Receipt" : "Bill";
    return createPdf(title, (doc) => {
      facts(doc, [
        ["Bill number", invoice.invoiceNumber],
        ["Date", formatDate(invoice.issuedAt)],
        ["Patient", invoice.patientName],
        ["Patient ID", invoice.patientId],
      ]);
      doc.moveDown(0.4);
      table(
        doc,
        [
          { label: "Description", width: 259 },
          { label: "Quantity", width: 60, align: "right" },
          { label: "Price", width: 90, align: "right" },
          { label: "Amount", width: 90, align: "right" },
        ],
        invoice.items.map((item) => [item.description, item.quantity, formatRupees(item.unitPaise), formatRupees(item.amountPaise)]),
      );
      if (invoice.discountPaise) {
        totalLine(doc, "Subtotal", formatRupees(invoice.subtotalPaise));
        totalLine(doc, "Discount", `- ${formatRupees(invoice.discountPaise)}`);
      }
      totalLine(doc, "Total", formatRupees(invoice.totalPaise), true);
      totalLine(doc, "Paid", formatRupees(invoice.paidPaise));
      if (invoice.status !== "cancelled") totalLine(doc, "Balance due", formatRupees(invoice.totalPaise - invoice.paidPaise), true);
      doc.moveDown(0.8);
      if (invoice.payments.length) {
        doc.font("bold").fontSize(11).fillColor(COLOURS.text).text("Payments", LEFT);
        doc.moveDown(0.4);
        table(
          doc,
          [
            { label: "Receipt number", width: 159 },
            { label: "Date", width: 90 },
            { label: "Method", width: 70 },
            { label: "Reference", width: 90 },
            { label: "Amount", width: 90, align: "right" },
          ],
          invoice.payments.map((payment) => [payment.receiptNumber, formatDate(payment.paidAt), METHOD[payment.method], payment.reference, formatRupees(payment.amountPaise)]),
        );
      }
      if (invoice.status === "cancelled") doc.font("bold").fontSize(11).text("This bill was cancelled.", LEFT);
      doc.font("body").fontSize(9).fillColor(COLOURS.soft).text("This receipt was made by computer and needs no signature.", LEFT, doc.y, { width: WIDTH });
    });
  },

  prescription({ prescription, patient, visit, doctorProfile }) {
    return createPdf("Prescription", (doc) => {
      facts(doc, [
        ["Patient", patient.fullName],
        ["Patient ID", patient.patientId],
        ["Age and gender", [patient.age != null ? `${patient.age} years` : "", patient.gender].filter(Boolean).join(", ")],
        ["Date", formatDate(prescription.issuedAt)],
        ["Prescription number", prescription.prescriptionNumber],
        ["Diagnosis", visit?.diagnosis || visit?.provisionalDiagnosis],
        ["Allergies", (patient.medicalFlags?.allergies || []).join(", ")],
      ]);
      doc.moveDown(0.4);
      table(
        doc,
        [
          { label: "Medicine", width: 159 },
          { label: "Dose", width: 70 },
          { label: "How often", width: 90 },
          { label: "For how long", width: 70 },
          { label: "Instructions", width: 110 },
        ],
        prescription.items.map((item) => [[item.name, item.strength].filter(Boolean).join(" "), item.dose, item.frequency, item.duration, item.instructions]),
      );
      if (visit?.advice) {
        doc.font("bold").fontSize(11).fillColor(COLOURS.text).text("Advice", LEFT);
        doc.font("body").fontSize(10).text(visit.advice, { width: WIDTH });
        doc.moveDown(0.6);
      }
      if (visit?.followUpDate) {
        doc.font("bold").fontSize(10).fillColor(COLOURS.text).text(`Next visit: ${formatDate(visit.followUpDate)}`, LEFT);
        doc.moveDown(0.6);
      }
      if (doc.y > 690) doc.addPage();
      doc.moveDown(2);
      doc.font("bold").fontSize(11).fillColor(COLOURS.text).text(prescription.doctorName, LEFT, doc.y, { width: WIDTH, align: "right" });
      doc.font("body").fontSize(9).fillColor(COLOURS.soft);
      const line = [doctorProfile?.qualification, doctorProfile?.registrationNumber && `Reg. no. ${doctorProfile.registrationNumber}`].filter(Boolean).join(", ");
      if (line) doc.text(line, { width: WIDTH, align: "right" });
    });
  },
};
