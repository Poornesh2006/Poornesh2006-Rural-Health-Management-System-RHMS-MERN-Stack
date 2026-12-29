/*
 * Demo uploaded reports (Part 2B).   npm run seed:reports
 *
 * Adds two sample reports to the demo patient Selvi Rajan (run
 * `npm run seed:reminders` first): a lab-result PDF and a PNG image.
 * The files are generated here, so no real patient data is involved.
 *
 * Safe to run again: it replaces only the reports it added before.
 * Refuses to run in production.
 */
import zlib from "zlib";
import PDFDocument from "pdfkit";
import { DateTime } from "luxon";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { ROLES } from "../constants/roles.js";
import { Patient } from "../models/patient.model.js";
import { PatientReport } from "../models/patient-report.model.js";
import { User } from "../models/user.model.js";
import { patientReportService } from "../services/patient-report.service.js";

const DEMO_NOTE = "Demo report (generated sample data)";
const day = (offset) => DateTime.now().setZone(CLINIC_TIMEZONE).plus({ days: offset }).toISODate();

function makePdf(patient) {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.fontSize(18).text("Rural Primary Health Centre — Laboratory", { align: "center" });
    doc.moveDown(0.3).fontSize(10).fillColor("#666").text("SAMPLE REPORT — demo data only", { align: "center" }).fillColor("#000");
    doc.moveDown(1.5).fontSize(12).text(`Patient: ${patient.fullName}   ID: ${patient.patientId}`);
    doc.text(`Test: Blood sugar profile        Date: ${day(-3)}`);
    doc.moveDown();
    const rows = [
      ["Fasting blood sugar", "142 mg/dL", "70 – 100", "HIGH"],
      ["Post-meal blood sugar", "198 mg/dL", "< 140", "HIGH"],
      ["HbA1c", "7.4 %", "< 5.7", "HIGH"],
    ];
    rows.forEach(([name, value, range, flag]) => doc.text(`${name.padEnd(26)} ${value.padEnd(12)} normal ${range.padEnd(10)} ${flag}`, { font: "Courier" }));
    doc.moveDown().font("Helvetica").text("Comment: Sugar levels above target. Review with doctor.");
    doc.end();
  });
}

/** A small PNG (grey "scan" with a lighter oval) built without any image library. */
function makePng(width = 320, height = 240) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 3 + 1);
    raw[row] = 0; // filter: none
    for (let x = 0; x < width; x += 1) {
      const dx = (x - width / 2) / (width * 0.32);
      const dy = (y - height / 2) / (height * 0.4);
      const inside = dx * dx + dy * dy < 1;
      const value = inside ? 170 + Math.round(40 * (1 - dx * dx - dy * dy)) : 30 + ((x * 7 + y * 3) % 12);
      raw.fill(value, row + 1 + x * 3, row + 4 + x * 3);
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buffer) => {
    let c = 0xffffffff;
    for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([length, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function main() {
  if (env.nodeEnv === "production" && !process.argv.includes("--force")) {
    throw new Error("Refusing to add demo data in production.");
  }
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 15000 });

  const patient = await Patient.findOne({ phone: "9876500003", firstName: "Selvi", deletedAt: null }).lean();
  if (!patient) throw new Error("Run `npm run seed:reminders` first (it creates the demo patient Selvi Rajan).");
  const uploader = await User.findOne({ role: ROLES.LAB_TECHNICIAN, isActive: true }).lean()
    || (await User.findOne({ role: ROLES.DOCTOR, isActive: true }).lean());
  const actor = { sub: String(uploader._id), role: uploader.role, fullName: uploader.fullName };

  for (const old of await PatientReport.find({ patientRef: patient._id, notes: DEMO_NOTE }).lean()) {
    await patientReportService.remove(patient.patientId, String(old._id), { ...actor, role: ROLES.ADMIN, sub: String(old.uploadedBy) });
  }

  await patientReportService.upload(
    patient.patientId,
    actor,
    { title: "Blood sugar profile", category: "lab_result", reportDate: day(-3), notes: DEMO_NOTE },
    { buffer: await makePdf(patient), originalname: "blood-sugar-profile.pdf" },
  );
  await patientReportService.upload(
    patient.patientId,
    actor,
    { title: "Abdomen ultrasound (image)", category: "scan", reportDate: day(-10), notes: DEMO_NOTE },
    { buffer: makePng(), originalname: "abdomen-usg.png" },
  );

  console.log(`
Demo reports added for ${patient.fullName} (${patient.patientId}), uploaded as ${uploader.fullName}:
  - Blood sugar profile (PDF)
  - Abdomen ultrasound (PNG)
Staff: Patients -> ${patient.fullName} -> Reports tab.  Patient app: My health record -> Reports.
`);
}

main()
  .catch((error) => {
    console.error(`Seeding failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
