/* Chapters 8 to 10: code, database, API. */
import "./chapters-1.mjs"; // first, so the chapters stay in order
import { PAGE } from "../parts.mjs";
import * as draw from "./charts.mjs";
import { api, beside, big, chain, chapter, code, esc, facts, figure, film, flow, h, honest, key, lead, list, p, phone, remember, sample, shot, t, table, tamil, walk } from "./kit.mjs";

const files = (rows) => table(["File", "Job"], rows, "dense");
const ends = (...rows) => p(`**API:** ${rows.map((row) => `\`${row}\``).join(", ")}`);

/* ---------------------------------------------------------------- 8 */
chapter("modules", "Code walkthrough", "The main modules, with real code", "technology", "violet", [
  lead("Twelve modules, one after the other. Each has a flow, the key files, a short piece of the **real code** and the API addresses. The number after \"line\" shows where the piece starts in the file."),

  h("1. Sign-in and roles", "m-auth"),
  flow("login-flow"),
  files([["backend/src/services/auth.service.js", "Sign in, sessions, tokens, password reset"], ["backend/src/services/otp.service.js", "One-time codes"], ["backend/src/middlewares/auth.js", "requireAuth, requireRoles, requireStaff"], ["frontend/src/context/AuthContext.jsx", "Who is signed in"], ["frontend/src/services/api.js", "Adds the token, renews it"]]),
  code("backend/src/services/auth.service.js", "async login(payload", 20, [["2", "Zod checks that an identifier and a password were sent."], ["3", "Finds the account by email, by the last 10 digits of the phone, or by patient ID."], ["5–9", "No account, or switched off: 401 with the same words as a wrong password. A stranger cannot learn who has an account."], ["11", "bcrypt hashes the typed password in the same way and compares."], ["19", "Makes the two tokens and remembers this device in `activeSessions`."]]),
  code("backend/src/middlewares/auth.js", "export function requireRoles", 13, [["1", "Give it the allowed roles, it gives back a guard."], ["3–5", "Not signed in: 401."], ["7–9", "Signed in but wrong role: 403, Access denied."], ["11", "Allowed: go on to the controller."]]),
  p("A one-time code has 6 digits, works for 10 minutes, allows 5 tries and can be used once. Only a keyed hash (HMAC-SHA256) of it is stored."),
  ends("POST /auth/login", "POST /auth/code", "POST /auth/login-code", "POST /auth/refresh", "GET /auth/sessions"),
  await film("login-flow"),

  h("2. Patient registration and health ID", "m-patient"),
  chain([["desk", "Form", "Name, phone, village", "rose"], ["search", "Same person?", "duplicate-check", "amber"], ["check", "Zod", "Types and lengths", "blue"], ["key", "Counter + 1", "Next number", "violet"], ["qr", "QR value", "Random, no details", "violet"], ["database", "Saved", "patients", "teal"]]),
  shot("register", { from: 1, cap: "1: the name. 2: the phone number. After these, the app looks for the same person before it saves." }),
  files([["frontend/src/pages/patients/RegisterPatientPage.jsx", "The form and the duplicate warning"], ["backend/src/services/patient.service.js", "Create, update, archive, restore"], ["backend/src/utils/id-generator.js", "All record numbers"], ["backend/src/models/patient.model.js", "What a patient record holds"]]),
  code("backend/src/utils/id-generator.js", "async function nextNumber", 4, [["2", "Adds 1 to the counter in **one step**. Two servers at once still get two different numbers. `upsert` makes the counter if it is new."], ["3", "184 becomes 000184."]]),
  code("backend/src/utils/id-generator.js", "export async function generatePatientId", 4, [["2", "The year in clinic time."], ["3", "Result: `RPHC-PAT-2026-000184`."]]),
  code("backend/src/services/patient.service.js", "async createPatient(payload", 14, [["2", "Checks the input."], ["3", "Gets the health ID."], ["11", "The QR card holds a random value. If someone finds the card, it tells nothing about the patient."], ["12", "Age is worked out from the birth date."]]),
  honest("Our health ID is made by RHMS. It is **not** an ABHA number and is not linked to the national health system."),
  ends("POST /patients/duplicate-check", "POST /patients", "GET /patients", "PATCH /patients/:patientId", "POST /patients/:patientId/archive"),
  await film("registration"),

  h("3. Visit history and consultation", "m-visit"),
  chain([["megaphone", "Call next", "Queue", "blue"], ["stethoscope", "Consult", "Readings, diagnosis", "teal"], ["pill", "Prescribe", "Medicines, tests", "teal"], ["database", "One save", "Visit, prescription, lab, next visit", "violet"], ["bell", "Tell others", "Pharmacy, lab, patient", "amber"]]),
  shot("consult-2", { from: 1, zoom: PAGE, cap: "The consultation page. The markers show the parts the doctor fills in first." }),
  files([["backend/src/services/consultation.service.js", "Start and finish a visit"], ["backend/src/db/transaction.js", "All or nothing saving"], ["backend/src/services/timeline.service.js", "History in date order"], ["frontend/src/pages/doctors/", "The doctor's desk"]]),
  code("backend/src/db/transaction.js", "export async function beginWork", 14, [["2–3", "If the database can do transactions, start one. MongoDB Atlas can."], ["6", "`commit`: keep everything."], ["8–10", "`abort`: undo everything, for example when the lab request fails to save."]]),
  key("Finishing a visit changes several collections. A **transaction** makes sure all of them are saved, or none."),
  ends("POST /consultations/start", "POST /consultations/complete", "GET /visits", "GET /patients/:patientId/timeline"),
  await film("doctor-prescription"),

  h("4. Prescriptions and pharmacy", "m-rx"),
  chain([["stethoscope", "Doctor writes", "items [ ]", "teal"], ["clock", "Medicine plan", "One per medicine", "amber"], ["pill", "Doses", "One row per dose", "amber"], ["flask", "Pharmacist", "Batch that expires first", "violet"], ["file", "PDF", "Prescription", "blue"]]),
  p("The same prescription is used three times: by the pharmacist, by the patient, and by the reminder job. For \"1 tablet, morning and night, 5 days\" the system writes 10 rows in `medicationdoses`, each with its own time."),
  files([["backend/src/services/pharmacy.service.js", "Stock, dispensing, substitution"], ["backend/src/services/care-plan.service.js", "Medicine plans, doses, next visit"], ["backend/src/services/prescription-document.service.js", "The PDF"]]),
  table(["Prescription status", "Meaning"], [["`pending_pharmacy`", "At the pharmacy, nothing given yet"], ["`partially_dispensed`", "Some medicines given, the rest later"], ["`fully_dispensed`", "All given; the stock is reduced"], ["`cancelled`, `expired`", "No longer to be given"]]),
  p("If a medicine is out of stock, the pharmacist can ask for another one (a substitution). The doctor says yes or no."),
  ends("GET /pharmacy/prescriptions/pending", "POST /pharmacy/prescriptions/:prescriptionId/dispense", "POST /patients/:patientId/care-plan/medications"),

  h("5. Appointments", "m-appointment"),
  flow("slot-clash"),
  files([["backend/src/services/appointment.service.js", "Book, move, cancel"], ["backend/src/services/patient-appointment.service.js", "The same for patients, only for themselves"], ["backend/src/services/doctor-schedule.service.js", "Working days, breaks, free times"], ["frontend/src/components/appointments/BookAppointmentDialog.jsx", "The booking window"]]),
  code("backend/src/services/appointment.service.js", "const slotKeyOf", 1, [["1", "Doctor, date and time become one text. The database has a **unique index** on it."]]),
  code("backend/src/services/appointment.service.js", "function slotConflict", 9, [["2", "11000 is MongoDB's number for \"this value already exists\"."], ["3–5", "Turn it into a friendly 409 answer. The screen shows it beside the time."], ["8", "Any other error goes on unchanged."]]),
  p("Moving a visit makes a **new** appointment and links the two, so the history stays. Cancelling frees the slotKey, so another patient can take the time."),
  ends("GET /doctor-schedules/slots", "POST /me/appointments", "POST /appointments/:appointmentId/reschedule"),
  await film("slot-clash"),

  h("6. Reminders and the scheduler", "m-reminder"),
  flow("reminder-life"),
  files([["backend/src/services/jobs.service.js", "The timers"], ["backend/src/services/reminder.service.js", "Plan, check, deliver"], ["backend/src/constants/reminders.js", "Types, times, tries"], ["backend/src/models/reminder.model.js", "The reminder log"]]),
  code("backend/src/services/jobs.service.js", "async function runJob", 13, [["2", "If the last round is still busy, skip this one."], ["5", "Run the job, for example the reminder check."], ["8–9", "An error is written to the log. The server keeps running."], ["11", "Ready for the next round."]]),
  code("backend/src/services/reminder.service.js", "async function createOnce", 8, [["3", "Try to write the reminder."], ["5", "The unique `dedupeKey` already exists: this reminder was planned before, so do nothing."]]),
  code("backend/src/services/reminder.service.js", "// Atomic claim of one due", 12, [["2–7", "Find one reminder that is due, or one that a crashed server left behind."], ["9", "In the same step, mark it as processing and lock it for 5 minutes. **No other server can take it.**"], ["10", "The oldest first."]]),
  p("Chapter 11 follows a reminder from start to end."),
  ends("GET /reminders", "GET /reminders/stats", "POST /reminders/run", "POST /reminders/:reminderId/retry", "POST /jobs/tick"),
  await film("reminder-life"),

  h("7. Messages: one queue, many companies", "m-message"),
  chain([["bell", "Any part", "enqueue()", "blue"], ["language", "Template", "Tamil or English", "blue"], ["database", "message_logs", "status: queued", "violet"], ["clock", "Worker", "Every 10 seconds", "amber"], ["gear", "Provider", "Chosen in settings", "teal"], ["check", "Report", "Delivered", "teal"]]),
  files([["backend/src/services/message-queue.service.js", "Queue, quiet hours, tries, fallback"], ["backend/src/services/email-provider.service.js", "Brevo, Resend, SendGrid, SMTP"], ["backend/src/services/sms-provider.service.js", "Twilio, MSG91, Fast2SMS"], ["backend/src/services/whatsapp-provider.service.js", "Meta, Twilio, MSG91"], ["backend/src/services/notification-template.service.js", "The wording"], ["backend/src/services/message-webhook.service.js", "Delivery reports"]]),
  code("backend/src/services/email-provider.service.js", "async brevo({", 14, [["1", "Every provider has the same input. The rest of the code does not know which company is used."], ["2–3", "Calls Brevo with the key from the settings file, never from the code."], ["6–11", "Puts our words into the form that Brevo wants."]]),
  code("backend/src/services/message-queue.service.js", "export function quietUntil", 8, [["3", "The time now, in the clinic."], ["4", "Between 7 AM and 9 PM: not quiet, send."], ["7", "Otherwise: the next 7 AM. The message waits until then."]]),
  honest("The live site sends email and web notifications. For SMS and WhatsApp the rows say `not_sent`, because no company is connected. To connect one: set `SMS_PROVIDER` and its keys. No code change is needed. SMS in India also needs DLT registration of the sender and the text."),
  ends("GET /messages", "POST /messages/campaigns", "PUT /messages/templates/:id", "POST /webhooks/messages/:provider/:secret"),

  h("8. Health tracking", "m-health"),
  chain([["phone", "Patient types", "132 / 85", "rose"], ["check", "Possible?", "Typing mistakes refused", "blue"], ["heart", "Compare", "With the usual range", "teal"], ["bars", "Chart", "Week, month, 3 months", "violet"], ["stethoscope", "Doctor", "Sees it in the file", "amber"]]),
  code("backend/src/services/health-tracking.service.js", "function rate(number, range)", 7, [["2", "Nothing to compare: normal. Weight has no single range."], ["3", "Very low or very high: urgent. The app says to contact the clinic."], ["4–5", "A little outside: low or high."]]),
  table(["Reading", "Low below", "High from", "Urgent"], [["Upper BP (mmHg)", "90", "140", "80 or less, 180 or more"], ["Lower BP (mmHg)", "60", "90", "50 or less, 120 or more"], ["Fasting sugar (mg/dL)", "70", "126", "54 or less, 300 or more"], ["Sugar after food (mg/dL)", "70", "200", "54 or less, 300 or more"], ["Temperature (°F)", "96.5", "100.4", "95 or less, 103 or more"], ["Pulse (per minute)", "50", "100", "40 or less, 130 or more"]], "dense"),
  p("These numbers are in `backend/src/constants/health.js`. The comment there says: common adult guidance, a nudge and not a diagnosis."),
  ends("POST /me/health/readings", "GET /me/health", "PUT /patients/:patientId/health/plan"),

  h("9. Billing and PDFs", "m-billing"),
  chain([["rupee", "Items", "From the price list", "blue"], ["database", "Bill", "unpaid", "violet"], ["check", "Payment", "Cash, UPI, card, insurance", "teal"], ["file", "Receipt", "PDF", "amber"]]),
  code("backend/src/services/billing.service.js", "function upiLink", 7, [["2", "What is still due. Money is kept in **paise as whole numbers**: ₹50.10 is 5010. Decimals make small mistakes in computers."], ["3", "No UPI ID, nothing due, or cancelled: no link."], ["4–6", "Builds a link that opens any UPI app with the amount filled in."]]),
  p("PDFs are made on the server with pdfkit (`pdf.service.js`). The Noto Sans Tamil font is inside the project, so Tamil names print correctly."),
  honest("The UPI link only opens the payment app. RHMS does not hear from the bank; the receptionist confirms that the money came. The headings on the PDFs are in English."),
  ends("POST /billing/invoices", "POST /billing/invoices/:id/payments", "GET /billing/invoices/:id/pdf"),

  h("10. Offline mode and sync", "m-offline"),
  flow("offline-sync"),
  shot("offline-saved", { zoom: PAGE, cap: "Saved without internet: \"Saved on this device. It will be sent when the internet is back.\"" }),
  files([["frontend/src/context/ConnectivityContext.jsx", "Knows if we are online, sends waiting changes"], ["frontend/src/services/offline-db.js", "IndexedDB storage"], ["frontend/vite.config.js", "Which files the service worker keeps"]]),
  code("frontend/src/context/ConnectivityContext.jsx", "for (const item of items)", 17, [["1–10", "Each waiting change is sent like a normal request."], ["11", "Only after a good answer is it removed from the device."], ["13–14", "409 means the server disagrees, for example the time was taken. It is marked as a conflict."]]),
  honest("Offline covers: opening the app, **registering a patient** and **booking from the desk**. Records that were not opened before cannot be read. Waiting changes are sent when the browser says the internet is back. The app adds an `x-idempotency-key`, but the server does **not** use it yet, so a repeated send could make a second copy."),
  await film("offline-sync"),

  h("11. Tamil and English", "m-language"),
  chain([["language", "Pick தமிழ்", "Top bar", "rose"], ["download", "Load ta.json", "Only when needed", "blue"], ["screen", "Draw again", "All texts change", "teal"], ["database", "Save choice", "Messages follow it", "violet"]]),
  code("frontend/src/i18n/index.js", "export async function applyLanguage", 8, [["2", "An unknown language falls back to English."], ["3", "Fetches the Tamil file the first time."], ["4", "All open screens change."], ["5", "Remembered on this device."]]),
  p("On a screen we never write the words directly. We write a key: `t(\"navigation.patients\")`. The command `npm run i18n:check -w frontend` fails if a key is missing in one language. There are 3,044 texts in the frontend and 82 in the backend."),
  ends("PUT /auth/language", "POST /names"),

  h("12. Download and install", "m-install"),
  chain([["screen", "Open the site", "/download", "blue"], ["search", "Which device?", "detectDevice()", "amber"], ["download", "Right way", "PWA, APK or steps", "teal"], ["phone", "Icon", "On the home screen", "rose"]]),
  code("frontend/src/utils/install.js", "window.addEventListener(\"beforeinstallprompt\"", 7, [["1", "Chrome and Edge fire this event when the site may be installed."], ["2–3", "Stop the browser's own bar and keep the event for our button."], ["6", "Now the Install button can appear."]]),
  p("An iPhone has no such event, so the page shows the steps: Share, then Add to Home Screen. Android users can also download the signed APK. App versions are rows in `app_releases`, so the administrator can add one without a programmer."),
  ends("GET /public/app-releases", "POST /app-releases"),
  await film("install"),
  remember("For any module, tell the story in this order: **screen, API address, service, collection, what happens next**."),
  tamil(["பன்னிரண்டு முக்கியப் பகுதிகள்; ஒவ்வொன்றுக்கும் ஓட்டப்படம், கோப்புகள், உண்மையான குறியீடு உள்ளன.", "எண்கள் மீண்டும் வராது: counters என்ற தொகுப்பு ஒரே படியில் எண்ணைக் கூட்டும்.", "ஒரே நேரத்தை இருவர் முன்பதிவு செய்ய முடியாது: slotKey தனித்துவமானது.", "இணையம் இல்லாதபோது பதிவு சாதனத்தில் சேமிக்கப்பட்டு, பிறகு அனுப்பப்படும்."]),
]);

/* ---------------------------------------------------------------- 9 */
const about = {
  "People and access": ["teal", { users: "Sign-in accounts of staff and patients", patients: "One record for each patient. The centre of everything", doctor_profiles: "Qualification, languages and experience of a doctor", familylinks: "Who may look after whose record", user_settings: "Theme and display choices", otp_codes: "One-time codes, stored as a hash, removed by themselves", organizations: "The health society that runs the clinics", facilities: "Health centres and hospitals", counters: "The last number given for each kind of record" }],
  "Front desk and visits": ["blue", { doctorschedules: "Working days, hours, breaks and slot length", appointments: "Booked visits", queueentries: "Today's tokens", visits: "What happened in a consultation", prescriptions: "Medicines written by the doctor", nextvisits: "The date the patient should come back", referrals: "Sending a patient to another hospital", consents: "Permission to share a record", patientreports: "Details of uploaded files (the file itself is in GridFS)", visit_feedback: "Stars and comments" }],
  "Medicines and pharmacy": ["amber", { medicationplans: "One medicine for a number of days", medicationdoses: "One row for each dose time", medicines: "Medicine catalogue", medicinebatches: "Stock with batch number and expiry", stockmovements: "Every change of stock", dispensingrecords: "What was handed out", suppliers: "Who sells the medicines" }],
  "Laboratory, vaccines, health readings": ["violet", { labtestcatalogues: "Tests the lab can do", labrequests: "Tests asked by the doctor", labsamples: "Samples taken", labresults: "Results, checked and reviewed", vaccines: "Vaccine catalogue", vaccinebatches: "Vaccine stock", vaccinationschedules: "Which vaccine at which age", vaccinationrecords: "Vaccines given", healthreadings: "Home and clinic readings", healthtrackingplans: "What to check at home, and when" }],
  "Reminders and messages": ["rose", { reminders: "The reminder log", reminderpreferences: "Which reminders a patient wants, and dose times", notifications: "Messages in the bell", notificationpreferences: "Channels and language of a user", notificationtemplates: "Wording of automatic messages", message_logs: "The queue and history of email, SMS, WhatsApp, push", message_outbox: "Preview of messages that were not sent", message_campaigns: "Announcements", contact_blocks: "Never message this number or address", pushsubscriptions: "Devices that allowed notifications" }],
  "Money": ["blue", { service_prices: "Price list", invoices: "Bills with items and payments" }],
  "Community and daily work": ["teal", { households: "Families and houses", outreachcamps: "Village camps", followuptasks: "Jobs for staff", shifthandovers: "Notes between shifts", alerts: "Warnings" }],
  "System": ["violet", { systemsettings: "Clinic details and switches", app_releases: "Versions of the installable app", auditlogs: "Who did what, and when", savedreports: "Saved report settings", backupjobs: "Backups made", devices: "Registered devices", documentverifications: "Codes that prove a paper is genuine", featureflags: "Switches for features", integrationconnections: "Outside systems", aiaudits: "Drafts made and the staff decision", rate_limit_hits: "Counters for limits, removed by themselves" }],
};
const known = new Set(Object.values(about).flatMap(([, tables]) => Object.keys(tables)));
for (const { name } of facts.tables) if (!known.has(name)) throw new Error(`No words about ${name}`);
const short = { String: "text", Number: "number", Date: "date", Boolean: "yes/no", ObjectId: "link", Mixed: "any" };
const tableCard = (name, text) => {
  const { fields, indexes } = facts.tables.find((item) => item.name === name);
  const columns = fields.map(([field, type, required, refers]) => {
    const to = refers.match(/→ (\w+)/)?.[1];
    const kind = type.replace(/ObjectId/g, "link").replace(/\b(String|Number|Date|Boolean|Mixed)\b/g, (word) => short[word]);
    return `${required ? `<b>${field}</b>` : field}${to ? ` → ${to}` : kind === "text" ? "" : ` <i>${esc(kind)}</i>`}`;
  });
  const unique = indexes.filter((index) => index.includes("(unique)")).map((index) => index.replace(" (unique)", "").replace(/:-?1/g, ""));
  return `<div class="db"><h4>${name}</h4> – ${t(text)}.<p class="cols-list">${columns.join(", ")}</p>${unique.length ? `<small>Unique: ${unique.join("; ")}</small>` : ""}</div>`;
};
chapter("database", "Database", "64 collections, their fields and links", "technology", "violet", [
  lead("RHMS uses **MongoDB**. It is a **document database (NoSQL)**, not SQL. If someone asks for tables and SQL, say this first, then use the word list below."),
  table(["SQL word", "MongoDB word", "In our project"], [["Table", "Collection", "`patients`"], ["Row", "Document", "One patient"], ["Column", "Field", "`phone`"], ["Primary key", "`_id` (ObjectId)", "Made by MongoDB for every document"], ["Foreign key", "Reference (`ref`)", "`patientRef` points to a patient"], ["JOIN", "`populate()` or `$lookup`", "Visit with its patient"], ["CREATE TABLE", "Mongoose schema and a migration", "`models/` and `migrations/`"]], "dense"),
  h("Relationships in words"),
  list(["One patient has many visits, appointments, medicine plans, bills and reminders.", "One visit has at most one prescription, and any number of lab requests.", "One medicine plan has many doses.", "A user account of a patient points to one patient record (`patientRef`).", "A family link joins a user (the manager) to a patient (the member). This is a many-to-many relation."]),
  h("Why some data is inside, and some is linked"),
  table(["Way", "When", "Example"], [["Inside the document", "It belongs only to this record and is read together", "Items and payments inside a bill; medicines inside a prescription; BP inside a visit"], ["Linked by reference", "It is shared, or grows without end", "Visits of a patient; doses of a plan"], ["Copied on purpose", "The old value must stay true, and lists open faster", "`patientName` on a reminder, `doctorName` on a visit"]]),
  h("Entity relationship diagram"),
  figure(draw.er(), "The 16 main collections. PK: main key. UK: unique. FK: link to another collection. 1 and N: one and many.").replace('class="fig"', 'class="fig er"'),
  key("In SQL terms, the linked part is close to third normal form. The copies are planned: a prescription must still show the doctor's name of that day."),
  h("Why migrations"),
  p("A migration is a small program that changes the database one step, with a way back: `up` and `down`. We have 13. The tool `migrate-mongo` remembers which ones ran, in the collection `changelog`."),
  chain([["file", "Write", "npm run db:new", "blue"], ["play", "Run", "npm run db:migrate", "blue"], ["check", "Check", "npm run db:check", "teal"], ["server", "Live", "Runs before each start", "teal"]]),
  code("backend/migrations/20261230121911-centre-phone.js", "const CENTRE", 5, [["1", "Which row to change."], ["3", "`up`: writes the phone number, only if it is still empty."], ["5", "`down`: takes it out again."]]),
  list(["Every computer gets the same database shape.", "The change is in Git, so we can review it and see who made it.", "The live server refuses to start if a migration is missing."]),
  h("Why a seed script"),
  p("`npm run db:seed` fills an empty database with an invented clinic: 12 doctors in 8 departments, other staff, about 60 patients, visits, bills and stock. It lets us develop, test and present without real patient data. The same run always gives the same people, because the random numbers start from a fixed value."),
  h("Indexes"),
  p("An index is like the index of a book: the database finds the page without reading everything. The 64 collections have about 280 indexes; 54 of them are unique and also **protect** the data."),
  table(["Index", "What it is for"], [["`patients.patientId` unique", "One health ID, one patient"], ["`appointments.slotKey` unique", "One booking for each doctor and time"], ["`reminders.dedupeKey` unique", "The same reminder is never sent twice"], ["`visits: patientId, visitDate`", "Opens the history quickly, newest first"], ["`message_logs: status, nextAttemptAt`", "The worker finds what is due"], ["`otp_codes`, `rate_limit_hits` (TTL)", "MongoDB deletes old rows by itself"]]),
  h("Useful queries"),
  p("MongoDB on top, the same idea in SQL below. The SQL is only to help you explain; RHMS does not run SQL."),
  sample("1. The last five visits of a patient", `db.visits.find({ patientId: "RPHC-PAT-2026-000001", deletedAt: null }).sort({ visitDate: -1 }).limit(5)
-- SELECT * FROM visits WHERE patient_id = 'RPHC-PAT-2026-000001' AND deleted_at IS NULL ORDER BY visit_date DESC LIMIT 5;`),
  sample("2. Patients in each village", `db.patients.aggregate([{ $match: { deletedAt: null } }, { $group: { _id: "$address.village", total: { $sum: 1 } } }, { $sort: { total: -1 } }])
-- SELECT village, COUNT(*) AS total FROM patients WHERE deleted_at IS NULL GROUP BY village ORDER BY total DESC;`),
  sample("3. Reminders that failed", `db.reminders.find({ status: "failed" }, { type: 1, patientName: 1, lastError: 1 })
-- SELECT type, patient_name, last_error FROM reminders WHERE status = 'failed';`),
  sample("4. Money still to be paid (in rupees)", `db.invoices.aggregate([{ $match: { status: { $in: ["unpaid", "partly_paid"] } } }, { $group: { _id: null, due: { $sum: { $subtract: ["$totalPaise", "$paidPaise"] } } } }, { $project: { rupees: { $divide: ["$due", 100] } } }])
-- SELECT SUM(total_paise - paid_paise) / 100 AS rupees FROM invoices WHERE status IN ('unpaid', 'partly_paid');`),
  sample("5. Visits with the patient's phone number (a join)", `db.visits.aggregate([{ $lookup: { from: "patients", localField: "patientRef", foreignField: "_id", as: "patient" } }, { $unwind: "$patient" }, { $project: { visitId: 1, "patient.fullName": 1, "patient.phone": 1 } }])
-- SELECT v.visit_id, p.full_name, p.phone FROM visits v JOIN patients p ON p.id = v.patient_ref;`),
  sample("6. Medicines that expire in the next 30 days", `db.medicinebatches.find({ expiryDate: { $lte: new Date(Date.now() + 30 * 864e5) } }).sort({ expiryDate: 1 })
-- SELECT * FROM medicine_batches WHERE expiry_date <= CURRENT_DATE + 30 ORDER BY expiry_date;`),
  h("Every collection and its fields"),
  p("**Bold** means required. An arrow shows a link to another collection. Fields without a type are text. Every collection also has `_id`, and almost all have `createdAt` and `updatedAt`. Names ending in `[]` are lists. More detail is in `docs/DATABASE.md`."),
  ...Object.entries(about).flatMap(([title, [color, tables]]) => [h(title), `<div class="dbs c-${color}" data-split>${Object.entries(tables).map(([name, text]) => tableCard(name, text)).join("")}</div>`]),
  remember("Deleting a medical record only sets `deletedAt`. A small plugin (`soft-delete.js`) hides it from all normal queries."),
  tamil(["MongoDB ஒரு ஆவணத் தரவுத்தளம் (NoSQL); 64 தொகுப்புகள் உள்ளன.", "நோயாளி மையத்தில்; வருகை, மருந்துச் சீட்டு, கட்டணம், நினைவூட்டல் அதனுடன் இணைகின்றன.", "மாற்றங்கள் migration மூலம் மட்டுமே; மருத்துவப் பதிவுகள் அழிக்கப்படாது, மறைக்கப்படும்."]),
]);

/* ---------------------------------------------------------------- 10 */
const groups = [["/auth", "Sign-in and account"], ["/public", "Public pages"], ["/me", "Patient app"], ["/family", "Family accounts"], ["/patients", "Patients"], ["/appointments", "Appointments"], ["/doctor-schedules", "Doctors and free times"], ["/queue", "Queue and check-in"], ["/consultations", "Consultation"], ["/visits", "Visits"], ["/pharmacy", "Pharmacy"], ["/laboratory", "Laboratory"], ["/vaccination", "Vaccination"], ["/billing", "Billing"], ["/feedback", "Feedback"], ["/reminders", "Reminders"], ["/notifications", "Notifications"], ["/messages", "Message Center"], ["/dashboard", "Home pages"], ["/analytics", "Analytics"], ["/reports", "Reports"], ["/operations", "Community and daily work"], ["/platform", "Platform, referrals, AI review, devices"], ["/users", "Staff accounts"], ["/system", "Clinic and system settings"], ["/app-releases", "App versions"], ["/names", "Names in Tamil"], ["/webhooks", "Reports from email and SMS companies"], ["/jobs", "Keep-awake timer"]];
const counted = groups.reduce((sum, [prefix]) => sum + facts.api.filter((route) => route.path === prefix || route.path.startsWith(`${prefix}/`)).length, 0);
if (counted !== facts.api.length) throw new Error(`${counted} of ${facts.api.length} addresses are in a group`);
chapter("api", "API reference", "All 287 addresses, with real examples", "book", "amber", [
  lead("An API is the list of things the frontend may ask the backend. RHMS has a **REST** API: an address for each thing, and a method for the action. Every address starts with `/api/v1`."),
  table(["Method", "Meaning", "Example"], [["GET", "Read", "`GET /patients`"], ["POST", "Create, or do an action", "`POST /patients`"], ["PUT, PATCH", "Change", "`PATCH /patients/RPHC-PAT-2026-000001`"], ["DELETE", "Remove", "`DELETE /me/health/readings/…`"]]),
  h("The form of every answer"),
  sample("Good, and refused", `{ "success": true, "message": "Patient created successfully", "data": { "patientId": "RPHC-PAT-2026-000066", … } }
{ "success": false, "message": "Validation failed", "errors": [{ "field": "phone", "message": "…" }] }`),
  table(["Number", "Meaning", "When"], [["200, 201", "Done, created", "Normal"], ["400", "Wrong input", "A field is missing or has the wrong form"], ["401", "Not signed in", "Token missing or too old"], ["403", "Not allowed", "Wrong role, or somebody else's record"], ["404", "Not found", "Unknown ID"], ["409", "Conflict", "The time was just booked; the name exists already"], ["429", "Too many tries", "Limits"], ["500", "Our mistake", "Written to the log; the user sees a general message"]], "dense"),
  h("How to read the cards"),
  p("Each card shows the method, the address, what it does, and who may call it. **Send** is the request body, or the part after `?`. The number is the status, followed by the `data` of the answer, shortened. The examples were recorded from the running app with invented people. Codes, tokens, emails and phone numbers are masked. A part with a colon, such as `:patientId`, is filled in by the caller."),
  honest("282 of the 287 examples were recorded. Five were written from the code: the two webhooks, the keep-awake timer, and the two that mark or undo a dose."),
  ...groups.flatMap(([prefix, title]) => [h(`${title}`), api(prefix)]),
  key("You do not need to learn 287 addresses. Learn the pattern: **/module**, **/module/:id**, **/module/:id/action**."),
  tamil(["API என்பது திரை சேவையகத்திடம் கேட்கக்கூடியவற்றின் பட்டியல்; மொத்தம் 287 முகவரிகள்.", "GET படிக்க, POST உருவாக்க, PUT/PATCH மாற்ற, DELETE நீக்க.", "401: உள்நுழையவில்லை. 403: அனுமதி இல்லை. 409: மோதல்."]),
]);
