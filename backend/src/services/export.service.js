import { DateTime } from "luxon";
import writeExcelFile from "write-excel-file/node";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { formatDate, pdfService } from "./pdf.service.js";

const PDF_ROWS = 500;

/** "patientId" -> "Patient ID", "lab_results" -> "Lab results" */
function label(name) {
  const words = String(name).replaceAll("_", " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return (words.charAt(0).toUpperCase() + words.slice(1)).replace(/\bid\b/i, "ID").replace(/\bip\b/i, "IP");
}

function toText(value) {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return formatDate(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.map(toText).join(", ");
  if (typeof value === "object") return value.name || JSON.stringify(value);
  return String(value);
}

/** Codes such as "partially_dispensed" read as words; everything else stays as it is. */
const readable = (value) => (typeof value === "string" && /^[a-z]+(_[a-z]+)*$/.test(value) ? label(value) : toText(value));

/** A spreadsheet would run text starting with = + - @ as a formula. */
const safeCell = (text) => (/^[=+\-@\t\r]/.test(text) ? `'${text}` : text);

const period = (filters) => (filters?.from && filters?.to ? `${formatDate(filters.from)} to ${formatDate(new Date(new Date(filters.to).getTime() - 1))}` : "");
const madeAt = () => DateTime.now().setZone(CLINIC_TIMEZONE).toFormat("d LLL yyyy, h:mm a");

export const exportService = {
  buildPdf({ title, generatedBy, filters, columns, rows }) {
    const shown = rows.slice(0, PDF_ROWS);
    return pdfService.report({
      title,
      details: [
        ["Period", period(filters)],
        ["Records", String(rows.length)],
        ["Prepared by", generatedBy],
        ["Prepared on", madeAt()],
      ],
      columns: columns.map(label),
      rows: shown.map((row) => columns.map((column) => readable(row[column]))),
      note: [rows.length > shown.length ? `Showing the first ${shown.length} records. Download the spreadsheet for all of them.` : "", "Confidential: for clinic staff only."].filter(Boolean).join(" "),
    });
  },

  buildXlsx({ sheetName, columns, rows, filters, title }) {
    const cell = (value) => ({ type: String, value: safeCell(readable(value)) });
    const heading = (text) => ({ type: String, value: text, fontWeight: "bold" });
    return writeExcelFile([
      {
        sheet: label(sheetName).slice(0, 31),
        columns: columns.map(() => ({ width: 22 })),
        stickyRowsCount: 1,
        data: [columns.map((column) => heading(label(column))), ...rows.map((row) => columns.map((column) => cell(row[column])))],
      },
      {
        sheet: "About",
        columns: [{ width: 18 }, { width: 48 }],
        data: [
          [heading("Report"), cell(title)],
          [heading("Period"), cell(period(filters))],
          [heading("Prepared on"), cell(madeAt())],
        ],
      },
    ]).toBuffer();
  },

  async buildCsv({ columns, rows }) {
    const quote = (text) => `"${safeCell(text).replaceAll('"', '""')}"`;
    const lines = [columns.map((column) => quote(label(column))), ...rows.map((row) => columns.map((column) => quote(readable(row[column]))))];
    // The first character tells Excel the file is UTF-8, so Tamil names show correctly.
    return Buffer.from(`\uFEFF${lines.map((line) => line.join(",")).join("\r\n")}`, "utf-8");
  },
};
