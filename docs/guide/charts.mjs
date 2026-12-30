/* Diagrams and charts. Text in SVG uses the page's fonts. */
import { icon } from "./art.mjs";

export const flow = () => `<div class="flow">${[
  ["calendar", "Patient books", "Picks a doctor and a time on the phone.", "rose"],
  ["stethoscope", "Doctor treats", "Writes the visit, medicines and next date.", "teal"],
  ["bell", "Reminders are sent", "Doses, refills and the next visit.", "amber"],
  ["heart", "Patient follows up", "Comes back on time, and the circle repeats.", "blue"],
].map(([name, title, text, color], index) => `<div class="c-${color}"><b class="no">${index + 1}</b><span class="round">${icon(name, 34)}</span><h4>${title}</h4><p>${text}</p></div>`).join('<i class="arrow"></i>')}</div>`;

export const messageTimeline = () => {
  const events = [
    ["The first day", "key", "teal", [["Sign-up code", "At once, day or night"], ["Welcome", "As soon as the account is ready"]]],
    ["Booking", "calendar", "blue", [["Appointment confirmed", "At once"], ["Moved or cancelled", "At once, if plans change"]]],
    ["The day before", "bell", "amber", [["Visit tomorrow", "6 PM"]]],
    ["The day of the visit", "stethoscope", "rose", [["Visit today", "7 AM"], ["New prescription or report", "When the doctor finishes"], ["Payment receipt", "When the bill is paid"], ["How was your visit?", "3 hours later"]]],
    ["During treatment", "pill", "teal", [["Time for your medicine", "At each dose"], ["Refill soon", "9 AM, 2 days before it runs out"], ["Medicine expires soon", "9 AM, 3 days before"], ["Check your health", "When a reading is due"]]],
    ["If a visit is missed", "alert", "amber", [["We missed you", "8 PM the same day; the doctor is told"]]],
    ["Through the year", "heart", "violet", [["Birthday wishes", "9 AM"], ["Yearly check-up", "10 AM"], ["Clinic announcements", "When the clinic writes one"]]],
  ];
  return `<div class="msgline">${events.map(([when, name, color, items]) => `<section class="c-${color}"><span class="round">${icon(name, 22)}</span><h3>${when}</h3><ul>${items.map(([title, time]) => `<li><b>${title}</b><span>${time}</span></li>`).join("")}</ul></section>`).join("")}</div>`;
};

const DAY = 86400000;
export const gantt = () => {
  const start = Date.parse("2026-08-24"), end = Date.parse("2027-01-04");
  const left = 214, width = 700, x = (date) => left + ((Date.parse(date) - start) / (end - start)) * width;
  const rows = [
    ["Planning and first version", "2026-08-27", "2026-11-01", "27 Aug to 1 Nov", "#0f766e"],
    ["First hosting fixes", "2026-10-31", "2026-11-02", "1 Nov", "#0f766e"],
    ["UI redesign", "2026-11-02", "2026-12-05", "saved 5 Dec", "#2563eb"],
    ["Reminders engine", "2026-11-02", "2026-12-05", "saved 5 Dec", "#2563eb"],
    ["Family accounts", "2026-11-02", "2026-12-05", "saved 5 Dec", "#2563eb"],
    ["Languages: English, Tamil", "2026-11-02", "2026-12-05", "saved 5 Dec", "#2563eb"],
    ["Health tracking", "2026-11-02", "2026-12-05", "saved 5 Dec", "#2563eb"],
    ["Database and migrations", "2026-12-05", "2026-12-30", "saved 30 Dec", "#b45309"],
    ["Messaging, billing, front desk", "2026-12-05", "2026-12-30", "saved 30 Dec", "#b45309"],
    ["All-device support", "2026-12-05", "2026-12-30", "saved 30 Dec", "#b45309"],
    ["Deployment", "2026-12-29", "2026-12-31", "live 30 Dec", "#b45309"],
  ];
  const top = 46, step = 46, bottom = top + rows.length * step;
  return `<svg class="chart" viewBox="0 0 930 ${bottom + 14}" role="img" aria-label="Timeline of the project from August to December 2026">
    ${[["2026-09-01", "Sep"], ["2026-10-01", "Oct"], ["2026-11-01", "Nov"], ["2026-12-01", "Dec"], ["2027-01-01", "2027"]].map(([date, name]) => `<line x1="${x(date)}" x2="${x(date)}" y1="30" y2="${bottom}" stroke="#dfe6ea"/><text x="${x(date)}" y="20" text-anchor="middle" class="axis">${name}</text>`).join("")}
    ${rows.map(([name, from, to, label, color], index) => {
      const y = top + index * step, a = x(from), w = Math.max(x(to) - a, 9), outside = w < 110;
      return `<text x="0" y="${y + 21}" class="name">${name}</text><rect x="${a}" y="${y + 1}" width="${w}" height="30" rx="5" fill="${color}"/><text x="${outside ? a - 8 : a + 10}" y="${y + 21}" text-anchor="${outside ? "end" : "start"}" class="${outside ? "tag" : "in"}">${label}</text>`;
    }).join("")}</svg>
  <p class="legend"><span><i style="background:#0f766e"></i>First version</span><span><i style="background:#2563eb"></i>Patient app</span><span><i style="background:#b45309"></i>Full clinic and going live</span></p>`;
};

export const sameDay = () => `<ol class="day">${[
  ["01:49", "Everything moves onto the database", "Migrations, realistic starting data and a written description of the database.", "database", "teal"],
  ["02:11", "Messages, sign-up, billing and the front desk", "The queue that sends messages, one-time codes, bills, feedback and check-in.", "mail", "blue"],
  ["03:00", "Message Center and new screens", "A home page for each role, the medical timeline, the clinic overview and the public pages.", "screen", "violet"],
  ["03:27", "Consultation desk and device checks", "One form for the doctor, clearer reports, and checks on phones, tablets and computers.", "stethoscope", "rose"],
  ["03:39", "Speed", "Higher Lighthouse scores, and a script for going live.", "chart", "amber"],
  ["12:39", "The release is merged", "All the work joins the main version and goes to the hosting service.", "cloud", "teal"],
  ["12:55", "Faster public pages", "The map loads only when asked, and sign-up opens at once.", "clock", "blue"],
  ["13:39", "Delivery reports for email", "The app now learns whether each email arrived.", "check", "violet"],
].map(([time, title, text, name, color]) => `<li class="c-${color}"><time>${time}</time><span class="round">${icon(name, 20)}</span><div><h4>${title}</h4><p>${text}</p></div></li>`).join("")}</ol>`;

const node = (x, y, w, h, color, title, text) => `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="#fff" stroke="${color}" stroke-width="2.5"/><rect x="${x}" y="${y}" width="${w}" height="30" rx="12" fill="${color}"/><rect x="${x}" y="${y + 16}" width="${w}" height="14" fill="${color}"/><text x="${x + w / 2}" y="${y + 20.5}" text-anchor="middle" class="white">${title}</text>${text.map((line, index) => `<text x="${x + w / 2}" y="${y + 51 + index * 18}" text-anchor="middle" class="body">${line}</text>`).join("")}</g>`;
const arrowDefs = '<defs><marker id="tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0l10 5-10 5z" fill="#64748b"/></marker></defs>';
const line = (d, both = false) => `<path d="${d}" fill="none" stroke="#64748b" stroke-width="2.5" marker-end="url(#tip)"${both ? ' marker-start="url(#tip)"' : ""}/>`;

export const architecture = () => `<svg class="chart" viewBox="0 0 720 660" role="img" aria-label="How the parts of the system connect">${arrowDefs}
  <rect x="12" y="152" width="470" height="500" rx="18" fill="#eef6f5" stroke="#b9dcd7" stroke-dasharray="6 6"/><text x="30" y="178" class="axis">Hosted on Render</text>
  ${node(40, 10, 200, 88, "#be3a5b", "Phone or tablet", ["The installed app,", "or a browser"])}${node(262, 10, 200, 88, "#be3a5b", "Computer", ["Reception, doctor", "and administrator"])}
  ${node(126, 192, 250, 108, "#0f766e", "Frontend: the website", ["The screens people see", "React, Vite, Tailwind CSS", "English and Tamil"])}
  ${node(126, 358, 250, 108, "#2563eb", "Backend: the server", ["The rules of the clinic", "Node.js and Express", "Live updates"])}
  ${node(126, 528, 250, 108, "#b45309", "Job queue", ["Finds the messages", "that are due", "and sends them"])}
  ${node(512, 350, 200, 124, "#6d28d9", "Database", ["MongoDB Atlas", "Records, files", "and the list of", "messages"])}
  ${node(512, 520, 200, 124, "#475569", "Messaging providers", ["Brevo: email", "Twilio: SMS, WhatsApp", "Browser services:", "phone notifications"])}
  ${line("M140 100v52h62v38", true)}${line("M362 100v52h-62v38", true)}${line("M251 302v54", true)}${line("M378 412h132", true)}${line("M251 468v58", true)}${line("M378 582h132")}
</svg>`;

export const databaseMap = () => `<svg class="chart" viewBox="62 34 808 452" role="img" aria-label="Main lists in the database and how they connect">${arrowDefs}
  ${["M465 206V152", "M372 248H264", "M558 248h110", "M372 270h-55v138h-53", "M558 270h55v138h55", "M372 226h-55V92h-53", "M558 226h55V92h55", "M465 292v78"].map((d) => line(d)).join("")}
  ${node(372, 206, 186, 86, "#0f766e", "Patients", ["Name, phone, village,", "allergies"])}
  ${node(372, 52, 186, 98, "#475569", "Users", ["Sign-in and role:", "patient, doctor, reception,", "administrator"])}
  ${node(72, 46, 190, 92, "#2563eb", "Appointments", ["Doctor, date, time", "and the queue token"])}
  ${node(72, 202, 190, 92, "#2563eb", "Visits", ["Complaint, readings,", "diagnosis"])}
  ${node(72, 356, 190, 104, "#2563eb", "Prescriptions", ["Medicines and days.", "Lead to medicine plans", "and daily doses"])}
  ${node(670, 46, 190, 92, "#b45309", "Bills", ["Items, payments", "and receipts"])}
  ${node(670, 202, 190, 92, "#b45309", "Family links", ["Who looks after", "whom"])}
  ${node(670, 356, 190, 104, "#b45309", "Reports and readings", ["Lab results, files,", "blood pressure,", "sugar"])}
  ${node(372, 372, 186, 104, "#6d28d9", "Reminders", ["What is due, and when.", "Lead to notifications", "and sent messages"])}
</svg>`;

const ring = (score, size = 92) => `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><circle cx="50" cy="50" r="42" fill="none" stroke="#dcefe5" stroke-width="9"/><circle cx="50" cy="50" r="42" fill="none" stroke="#15803d" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(score / 100) * 263.9} 263.9" transform="rotate(-90 50 50)"/><text x="50" y="60" text-anchor="middle" class="score">${score}</text></svg>`;
export const scoreRings = () => `<table class="scores"><thead><tr><th>Speed</th><th>Phone</th><th>Computer</th></tr></thead><tbody>${[["Public home page", 94, 99], ["Sign in", 95, 100], ["Sign up", 87, 99], ["Pages for patients and staff, signed in", 99, 99]].map(([name, a, b], index) => `<tr><td>${name}${index === 3 ? "<small>99 or 100 on each page</small>" : ""}</td><td>${ring(a)}</td><td>${ring(b)}</td></tr>`).join("")}</tbody></table>`;
