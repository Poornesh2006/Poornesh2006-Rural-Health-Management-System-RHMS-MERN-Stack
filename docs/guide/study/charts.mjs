/* The drawings of the study guide. */
import { execFileSync } from "node:child_process";
import { icon } from "../art.mjs";
import { arrowDefs, line } from "../charts.mjs";
import { ROOT } from "../settings.mjs";

const C = { teal: "#0f766e", blue: "#1d4ed8", amber: "#b45309", rose: "#be3a5b", violet: "#6d28d9", slate: "#475569" };
const BG = { teal: "#e6f4f2", blue: "#e8effd", amber: "#fdf1dd", rose: "#fce9ee", violet: "#f0e9fd", slate: "#eef2f5" };
const svg = (width, height, label, inside) => `<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}">${arrowDefs}${inside}</svg>`;
const words = (x, y, text, cls = "body", anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${text}</text>`;
const pic = (name, x, y, color, size = 28) => `<g transform="translate(${x} ${y})" color="${C[color] || color}">${icon(name, size)}</g>`;
/** A box with a picture, a title and small lines. */
const box = (x, y, w, height, color, name, title, text = []) => `<rect x="${x}" y="${y}" width="${w}" height="${height}" rx="13" fill="${BG[color]}" stroke="${C[color]}" stroke-width="2"/>${pic(name, x + 13, y + 12, color, 26)}${words(x + 48, y + 30, title, "name", "start")}${text.map((row, index) => words(x + 15, y + 58 + index * 18, row, "body", "start")).join("")}`;

export const papervsapp = () => svg(900, 330, "Paper register compared with RHMS", `
  <rect x="0" y="0" width="415" height="330" rx="18" fill="${BG.amber}"/><rect x="485" y="0" width="415" height="330" rx="18" fill="${BG.teal}"/>
  ${pic("file", 22, 18, "amber", 36)}${words(72, 43, "Paper register", "head", "start")}${pic("phone", 507, 18, "teal", 36)}${words(557, 43, "RHMS", "head", "start")}
  ${[["Find an old visit: turn pages", "Search a name, or scan the card"], ["Book is in one room only", "Every room sees the same record"], ["Nobody tells the patient to come back", "Reminder the evening before, and at 7 AM"], ["Handwriting is hard to read", "Clear prescription, Tamil screens"], ["One wet or lost book: all gone", "Kept in a cloud database"], ["Monthly counting by hand", "Charts and Excel reports"]].map(([a, b], index) => { const y = 88 + index * 41; return `${pic("alert", 24, y - 15, "amber", 19)}${words(54, y, a, "tx", "start")}${pic("check", 507, y - 15, "teal", 19)}${words(537, y, b, "tx", "start")}<path d="M425 ${y - 5}h42" stroke="#64748b" stroke-width="2.5" marker-end="url(#tip)"/>`; }).join("")}`);

export const featureMap = () => {
  const groups = [["For patients", "user", "rose", ["Book a visit", "Medicine reminders", "Own health record", "Family accounts", "Home BP and sugar"]], ["Front desk", "desk", "blue", ["Register, health ID", "QR check-in", "Tokens and queue", "Bills, receipts, UPI", "Waiting-room screen"]], ["Doctors", "stethoscope", "teal", ["Consultation desk", "Prescriptions", "Lab requests", "Next visit", "Medical timeline"]], ["Pharmacy, lab, VHN", "flask", "violet", ["Stock and expiry", "Lab results", "Vaccination", "Households", "Follow-up board"]], ["Administrator", "bars", "amber", ["Clinic overview", "Message Center", "Reports", "Staff accounts", "Clinic settings"]]];
  return svg(900, 330, "Features by user group", groups.map(([title, name, color, items], index) => { const x = index * 181; return `<rect x="${x}" y="0" width="172" height="252" rx="15" fill="${BG[color]}"/><circle cx="${x + 86}" cy="38" r="25" fill="${C[color]}"/>${pic(name, x + 73, 25, "#fff", 26)}${words(x + 86, 88, title, "name")}${items.map((text, at) => words(x + 86, 116 + at * 27, text, "body")).join("")}`; }).join("") + `<rect x="0" y="268" width="896" height="60" rx="15" fill="#0b4f4a"/>${words(448, 292, "For everyone: English and Tamil, works offline, installs like an app", "white")}${words(448, 315, "Reminders by app, phone notification and email", "white")}`);
};

export const architecture = () => svg(900, 640, "How the parts of RHMS connect", `
  ${words(10, 20, "DEVICES", "axis", "start")}${box(10, 30, 210, 88, "rose", "phone", "Phone", ["Browser, installed PWA", "or Android APK"])}${box(240, 30, 210, 88, "rose", "screen", "Laptop", ["Browser or", "installed PWA"])}
  <rect x="10" y="158" width="600" height="472" rx="18" fill="none" stroke="#94a3b8" stroke-dasharray="7 6" stroke-width="2"/>${words(596, 182, "RENDER (hosting, Singapore)", "axis", "end")}
  ${box(30, 196, 560, 106, "teal", "screen", "Frontend: static site", ["React 19 + Vite + Tailwind CSS. English and Tamil.", "Service worker keeps the app files; IndexedDB keeps waiting changes.", ""])}
  <rect x="30" y="352" width="560" height="262" rx="15" fill="${BG.blue}" stroke="${C.blue}" stroke-width="2"/>${pic("server", 44, 362, "blue", 26)}${words(80, 381, "Backend: Node.js 22 + Express 5", "name", "start")}
  ${[["shield", "Middleware", "login, role, limits"], ["check", "Validators", "Zod checks input"], ["gear", "Services", "the clinic's rules"], ["database", "Models", "Mongoose"]].map(([name, a, b], index) => `<rect x="${44 + index * 135}" y="396" width="127" height="82" rx="10" fill="#fff"/>${pic(name, 95 + index * 135, 402, "blue", 24)}${words(107.5 + index * 135, 446, a, "name")}${words(107.5 + index * 135, 465, b, "tiny")}`).join("")}
  <rect x="44" y="492" width="532" height="108" rx="10" fill="${BG.amber}" stroke="${C.amber}"/>${pic("clock", 56, 500, "amber", 24)}${words(88, 518, "Background jobs (same server, by timer)", "name", "start")}${words(58, 544, "Reminders: every 60 s  ·  Notifications: every 60 s", "body", "start")}${words(58, 564, "Announcements: every 30 s  ·  Message queue: every 10 s", "body", "start")}${words(58, 586, "Socket.IO sends live updates to open screens", "body", "start")}
  ${box(680, 352, 210, 132, "violet", "database", "MongoDB Atlas", ["64 collections", "Uploaded report files", "The message queue", "Backups"])}
  ${box(680, 502, 210, 128, "slate", "chat", "Messaging", ["Email: Brevo, connected", "Web push: connected", "SMS, WhatsApp: code is", "ready, not connected"])}
  ${box(680, 158, 210, 144, "slate", "gear", "GitHub", ["Code and history", "Checks on every push", "Builds the Android app", "Keep-awake timer"])}
  ${line("M115 120v74", true)}${line("M345 120v74", true)}${line("M310 304v46", true)}${words(322, 332, "HTTPS (REST) and live connection", "tag", "start")}${line("M592 418h86", true)}${line("M592 566h86")}${line("M678 230h-66")}${words(645, 220, "deploy", "tag")}`);

export const layers = () => svg(900, 356, "Layers of protection around patient data", [["1", "HTTPS and security headers", "Data is encrypted on the way. CSP, no framing, no sniffing.", "slate"], ["2", "Rate limits", "Too many tries from one address are refused (429).", "slate"], ["3", "Sign-in", "bcrypt password hash or a one-time code. Signed tokens.", "blue"], ["4", "Role check", "requireRoles: a pharmacist cannot open staff accounts (403).", "blue"], ["5", "Ownership check", "A patient sees only their own record, or a linked family member's.", "teal"], ["6", "Input check", "Zod refuses wrong types, so query operators never reach the database.", "teal"], ["7", "Audit and soft delete", "Who did what is written down. Records are hidden, not erased.", "amber"]].map(([number, title, text, color], index) => { const x = index * 16, y = index * 50; return `<rect x="${x}" y="${y}" width="${900 - x * 2}" height="44" rx="12" fill="${BG[color]}" stroke="${C[color]}" stroke-width="1.6"/><circle cx="${x + 26}" cy="${y + 22}" r="13" fill="${C[color]}"/>${words(x + 26, y + 27, number, "white")}${words(x + 50, y + 28, title, "name", "start")}${words(x + 262, y + 28, text, "body", "start")}`; }).join(""));

export const dayClock = () => {
  const x = (hour) => 20 + hour * 35.8;
  const events = [[7, "Visit today", "blue", 0], [8, "Morning dose", "teal", 1], [9, "Refill, expiry, birthday", "amber", 2], [10, "Check-up", "violet", 3], [13, "Afternoon dose", "teal", 3], [18, "Visit tomorrow", "blue", 1], [20, "Night dose, missed-visit check", "rose", 0]];
  return svg(900, 300, "Reminders through one day", `<rect x="${x(0)}" y="180" width="${x(7) - x(0)}" height="46" fill="#1e293b" rx="8"/><rect x="${x(7)}" y="180" width="${x(21) - x(7)}" height="46" fill="${BG.teal}"/><rect x="${x(21)}" y="180" width="${x(24) - x(21)}" height="46" fill="#1e293b" rx="8"/>
  ${pic("moon", x(3.1), 189, "#fff", 26)}${words(x(14), 209, "Messages may go out: 7 AM to 9 PM", "name")}${pic("moon", x(22.1), 189, "#fff", 26)}
  ${[0, 3, 6, 9, 12, 15, 18, 21, 24].map((hour) => words(x(hour), 248, `${hour % 12 || 12} ${hour % 24 < 12 ? "AM" : "PM"}`, "axis", hour === 0 ? "start" : hour === 24 ? "end" : "middle")).join("")}
  ${events.map(([hour, text, color, level]) => { const y = 22 + level * 36; const left = hour >= 18; return `<path d="M${x(hour)} ${y + 8}V180" stroke="${C[color]}" stroke-width="2"/><circle cx="${x(hour)}" cy="${y}" r="8" fill="${C[color]}"/>${words(x(hour) + (left ? -14 : 14), y + 5, text, "tx", left ? "end" : "start")}`; }).join("")}
  ${words(20, 282, "Quiet hours, 9 PM to 7 AM: email, SMS and WhatsApp wait until 7 AM. One-time codes are the only exception.", "body", "start")}`);
};

export const retryLine = () => svg(900, 150, "Three tries, then a fallback", `${line("M40 62h820")}${[[60, "Try 1", "at once", "blue"], [270, "Try 2", "1 minute later", "amber"], [500, "Try 3", "5 minutes later", "amber"], [710, "Failed", "email goes out as SMS", "rose"]].map(([x, title, text, color]) => `<circle cx="${x + 30}" cy="62" r="24" fill="${C[color]}"/>${pic(color === "rose" ? "alert" : "mail", x + 17, 49, "#fff", 26)}${words(x + 30, 28, title, "name")}${words(x + 30, 110, text, "body")}`).join("")}${words(450, 142, "Works on any try: status sent, then delivered when the email company reports back.", "body")}`);

const card = (x, y, title, color, rows, w = 206) => `<rect x="${x}" y="${y}" width="${w}" height="${36 + rows.length * 18}" rx="9" fill="#fff" stroke="${C[color]}" stroke-width="2"/><rect x="${x}" y="${y}" width="${w}" height="27" rx="9" fill="${C[color]}"/><rect x="${x}" y="${y + 14}" width="${w}" height="13" fill="${C[color]}"/>${words(x + w / 2, y + 19, title, "white")}${rows.map((row, index) => words(x + 10, y + 45 + index * 18, row, "tiny", "start")).join("")}`;
/** The main collections. PK: main key, UK: unique, FK: points to another collection. */
export const er = () => {
  const X = [6, 239, 472, 705], Y = [6, 196, 386, 576];
  const one = (x, y, text) => `<circle cx="${x}" cy="${y}" r="9.5" fill="#0f172a"/>${words(x, y + 4, text, "dot")}`;
  const across = (row, column, a, b, dy = 60) => `${line(`M${X[column] + 206} ${Y[row] + dy}h27`).replace(' marker-end="url(#tip)"', "")}${one(X[column] + 206 + 4, Y[row] + dy, a)}${one(X[column + 1] - 4, Y[row] + dy, b)}`;
  const down = (column, row, from, a, b) => `<path d="M${X[column] + 103} ${from}V${Y[row]}" stroke="#64748b" stroke-width="2.5"/>${one(X[column] + 103, from + 6, a)}${one(X[column] + 103, Y[row] - 6, b)}`;
  const high = (rows) => 36 + rows * 18;
  return svg(917, 742, "Entity relationship diagram of the main collections", `
  ${card(X[0], Y[0], "doctor_profiles", "slate", ["PK _id", "FK user (unique)", "qualification, languages"])}
  ${card(X[1], Y[0], "users", "slate", ["PK _id", "UK email", "passwordHash, role", "FK patientRef (patients)", "FK primaryFacilityRef"])}
  ${card(X[2], Y[0], "appointments", "blue", ["PK _id", "UK appointmentNumber", "UK slotKey", "FK patientRef, doctorRef", "status, date, time"])}
  ${card(X[3], Y[0], "queueentries", "blue", ["PK _id", "UK queueDate + token", "FK appointmentRef", "FK patientRef, doctorRef", "status, priority"])}
  ${card(X[0], Y[1], "familylinks", "rose", ["PK _id", "UK manager + member", "FK managerUser", "FK memberPatient", "status"])}
  ${card(X[1], Y[1], "patients", "teal", ["PK _id", "UK patientId (health ID)", "name, birth date, phone", "allergies, conditions", "FK homeFacilityRef"])}
  ${card(X[2], Y[1], "visits", "teal", ["PK _id", "UK visitId", "FK patientRef, doctorRef", "FK appointmentRef", "vitals, diagnosis, notes"])}
  ${card(X[3], Y[1], "labrequests", "violet", ["PK _id", "UK requestNumber", "FK visitRef, patientRef", "tests [ ], status"])}
  ${card(X[0], Y[2], "medicationplans", "amber", ["PK _id", "FK patientRef, visitRef", "medicine, dose, slots", "startDate, endDate", "status"])}
  ${card(X[1], Y[2], "nextvisits", "amber", ["PK _id", "FK patientRef, doctorRef", "scheduledAt, version", "status"])}
  ${card(X[2], Y[2], "prescriptions", "teal", ["PK _id", "UK prescriptionNumber", "FK visitRef, patientRef", "items [ ] (medicines)", "status"])}
  ${card(X[3], Y[2], "labresults", "violet", ["PK _id", "FK labRequestRef", "FK testRef", "value, range, verified"])}
  ${card(X[0], Y[3], "medicationdoses", "amber", ["PK _id", "UK plan + time", "FK medicationRef", "scheduledFor, status"])}
  ${card(X[1], Y[3], "reminders", "amber", ["PK _id", "UK dedupeKey", "FK patientRef", "sourceRef (visit, dose…)", "dueAt, status, attempts"])}
  ${card(X[2], Y[3], "message_logs", "rose", ["PK _id", "UK dedupeKey", "FK reminderRef", "FK patientRef", "channel, status, attempts"])}
  ${card(X[3], Y[3], "invoices", "blue", ["PK _id", "UK invoiceNumber", "FK patientRef, visitRef", "items [ ], payments [ ]", "totalPaise, status"])}
  ${across(0, 0, "1", "1")}${across(0, 1, "1", "N")}${across(0, 2, "1", "1")}${across(1, 0, "N", "1")}${across(1, 1, "1", "N")}${across(1, 2, "1", "N")}${across(3, 1, "1", "N")}
  ${down(1, 1, Y[0] + high(5), "1", "1")}${down(2, 1, Y[0] + high(5), "1", "1")}${down(1, 2, Y[1] + high(5), "1", "N")}${down(2, 2, Y[1] + high(5), "1", "1")}${down(3, 2, Y[1] + high(4), "1", "N")}${down(0, 3, Y[2] + high(5), "1", "N")}${down(1, 3, Y[2] + high(4), "1", "N")}
  <path d="M${X[1] + 10} ${Y[1] + high(5)}v28H${X[0] + 150}V${Y[2]}" fill="none" stroke="#64748b" stroke-width="2.5"/>${one(X[1] + 10, Y[1] + high(5) + 6, "1")}${one(X[0] + 150, Y[2] - 6, "N")}`);
};

export const deploy = () => svg(900, 236, "From a change to the live site", `${[["desk", "Change", ["Edit on a branch,", "try it locally"], "slate"], ["cloud", "Push", ["Pull request", "on GitHub"], "slate"], ["check", "Checks", ["Server, words,", "browser journeys"], "amber"], ["megaphone", "Merge", ["into the", "main branch"], "blue"], ["server", "Render", ["Installs, migrates,", "starts"], "teal"], ["heart", "Live", ["/health/ready", "must answer"], "teal"]].map(([name, title, text, color], index) => { const x = index * 151; return `<rect x="${x}" y="20" width="136" height="142" rx="15" fill="${BG[color]}" stroke="${C[color]}" stroke-width="2"/>${pic(name, x + 52, 32, color, 32)}${words(x + 68, 88, title, "name")}${text.map((row, at) => words(x + 68, 114 + at * 18, row, "tiny")).join("")}${index < 5 ? `<path d="M${x + 137} 91h11" stroke="#64748b" stroke-width="3" marker-end="url(#tip)"/>` : ""}`; }).join("")}${line("M370 164v32H70v-30")}${words(220, 222, "A check fails: nothing goes live. Fix it and push again.", "tx")}`);

export const testTowers = () => {
  const rows = [["Server checks (node:test)", 39, "39 passed", "teal"], ["Browser checks (Playwright)", 286, "286 passed, 4 skipped", "blue"], ["Page-blocking tries, wrong role", 387, "387 tried, 0 got in", "violet"], ["API addresses called", 287, "287 answered", "amber"]];
  return svg(900, 200, "Number of checks", rows.map(([name, count, text, color], index) => { const y = 8 + index * 48; return `${words(0, y + 24, name, "tx", "start")}<rect x="270" y="${y + 4}" width="${count * 1.15}" height="30" rx="6" fill="${C[color]}"/>${words(280 + count * 1.15, y + 25, text, "tx", "start")}`; }).join(""));
};

export const commits = () => execFileSync("git", ["log", "--reverse", "--no-merges", "--format=%h|%ad|%s", "--date=format:%Y-%m-%dT%H:%M", "edae111"], { cwd: ROOT, encoding: "utf8" }).trim().split("\n").map((row) => { const [hash, at, ...text] = row.split("|"); return { hash, at, text: text.join("|") }; });
/** Two time scales: the months, and hour by hour for the two busiest days. */
export const gantt = () => {
  const day = (text) => new Date(`${text.slice(0, 10)}T00:00`).getTime() / 864e5;
  const first = day("2026-08-01"), months = (text) => 230 + ((day(text) - first) / (day("2027-01-01") - first)) * 660;
  const hours = (text) => 230 + (((new Date(text) - new Date("2026-12-29T18:00")) / 36e5) / 26) * 660;
  const top = [["First version", "2026-08-27", "2026-11-01", "slate"], ["First hosting fixes", "2026-11-01", "2026-11-03", "slate"], ["Patient app, reminders, family, Tamil", "2026-11-03", "2026-12-05", "rose"], ["Database, messages, live, apps, checks", "2026-12-29", "2026-12-31", "teal"]];
  const low = [["Pull request 1, database move", "2026-12-29T20:53", "2026-12-30T01:49", "violet"], ["Messages, billing, public pages", "2026-12-30T01:49", "2026-12-30T03:39", "blue"], ["Go live on Render", "2026-12-30T11:30", "2026-12-30T13:47", "amber"], ["Guide and films", "2026-12-30T13:47", "2026-12-30T14:58", "rose"], ["Address, doctors, installable app", "2026-12-30T14:58", "2026-12-30T17:52", "teal"], ["Final check and fixes", "2026-12-30T17:52", "2026-12-30T19:40", "slate"]];
  const all = commits();
  const bar = (scale, y, [name, from, to, color]) => `${words(0, y + 17, name, "tiny", "start")}<rect x="${scale(from)}" y="${y}" width="${Math.max(7, scale(to) - scale(from))}" height="24" rx="6" fill="${C[color]}"/>`;
  const dots = (scale, y, rows) => rows.map(({ at }) => `<circle cx="${scale(at)}" cy="${y}" r="4.5" fill="#ea580c" stroke="#fff"/>`).join("");
  return svg(900, 520, "Project timeline from the git history", `${words(0, 16, "THE MONTHS (2026)", "axis", "start")}${["08", "09", "10", "11", "12"].map((month, index) => `<path d="M${months(`2026-${month}-01`)} 30V196" stroke="#dfe6ea"/>${words(months(`2026-${month}-01`) + 4, 38, ["Aug", "Sep", "Oct", "Nov", "Dec"][index], "axis", "start")}`).join("")}${top.map((row, index) => bar(months, 48 + index * 31, row)).join("")}${words(0, 189, "Commits", "tiny", "start")}${dots(months, 184, all)}
  ${words(0, 236, "29 AND 30 DECEMBER, HOUR BY HOUR", "axis", "start")}${[18, 24, 30, 36, 42].map((hour) => { const at = new Date(new Date("2026-12-29T00:00").getTime() + hour * 36e5); return `<path d="M${hours(at)} 250V486" stroke="#dfe6ea"/>${words(hours(at) + 4, 258, `${hour === 24 ? "30 Dec " : ""}${at.getHours() % 12 || 12} ${at.getHours() < 12 ? "AM" : "PM"}`, "axis", "start")}`; }).join("")}${low.map((row, index) => bar(hours, 268 + index * 31, row)).join("")}${words(0, 475, "Commits", "tiny", "start")}${dots(hours, 470, all.filter(({ at }) => at >= "2026-12-29"))}
  <circle cx="8" cy="510" r="4.5" fill="#ea580c"/>${words(20, 514, `One dot is one saved change (${all.length} commits, without the merges).`, "body", "start")}`);
};

export const appDevices = () => svg(900, 210, "One code base, many devices", `${[["phone", "Android phone", "Browser, PWA or APK", "rose"], ["phone", "iPhone", "Browser or PWA (Safari)", "rose"], ["phone", "Tablet", "Browser or PWA", "violet"], ["screen", "Windows, Mac", "Browser or PWA", "blue"], ["screen", "Waiting-room TV", "Browser, full screen", "amber"]].map(([name, title, text, color], index) => { const x = index * 181; return `<rect x="${x}" y="98" width="172" height="104" rx="14" fill="${BG[color]}"/>${pic(name, x + 70, 108, color, 32)}${words(x + 86, 164, title, "name")}${words(x + 86, 186, text, "tiny")}<path d="M${x + 86} 60V94" stroke="#64748b" stroke-width="2.5" marker-end="url(#tip)"/>`; }).join("")}<rect x="0" y="6" width="896" height="54" rx="14" fill="#0b4f4a"/>${words(448, 40, "One website, written once (frontend/)", "white")}`);
