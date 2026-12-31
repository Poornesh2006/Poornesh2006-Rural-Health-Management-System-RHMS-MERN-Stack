/* The words and pictures of the guide, page by page. */
import { DIALOG, PAGE, bullets, cards, cols, film, h3, icon, important, note, opener, page, phone, role, row, scene, shot, steps, tablet, tip } from "./parts.mjs";
import { architecture, databaseMap, flow, gantt, messageTimeline, scoreRings, sameDay } from "./charts.mjs";
import { readFileSync } from "node:fs";
import { CLINIC } from "./settings.mjs";

const { clinic, project } = JSON.parse(readFileSync(CLINIC, "utf8"));

/* 1. Introduction */
page("intro", "Introduction", `${opener("intro")}
  <p class="lead">RHMS – Rural Primary Health and Visit History Management System is a website and phone app that runs a village clinic. Patients book visits and get reminders. Doctors, reception and the administrator do their daily work in the same place.</p>
  ${h3("The problem")}
  ${cards([
    ["file", "Paper gets lost", "Old prescriptions and reports are hard to find when the doctor needs them.", "rose"],
    ["clock", "Long waits", "Patients travel far, then wait without knowing when their turn will come.", "amber"],
    ["calendar", "Missed follow-ups", "People forget the next visit, or stop their medicine early.", "blue"],
  ], "three")}
  ${h3("What RHMS does about it")}
  ${bullets(["Keeps every visit, prescription, report and bill in one record.", "Gives each patient a token, and shows the queue on a screen in the waiting room.", "Reminds patients about visits and medicines by itself, in English or Tamil.", "Lets one person look after the whole family from a single phone."])}`,
{ lead: "A village clinic, organised in one app." });

page("intro", "Who it is for", `${scene("roles")}
  ${cards([
    ["user", "Patients and families", "Book visits, see prescriptions, note blood pressure and sugar, and get reminders.", "rose"],
    ["stethoscope", "Doctors", "See who is waiting, write the visit, prescribe, and set the next visit.", "teal"],
    ["desk", "Reception", "Register patients, check them in, run the queue and collect payments.", "amber"],
    ["gear", "Administrator", "See how the clinic is doing, and manage staff, settings and messages.", "violet"],
  ], "two")}
  <p>Pharmacy, laboratory and health-worker accounts exist too. Each person sees only the screens their work needs.</p>
  ${tip("New here? Read chapter 3 for the whole idea on one page. Then open your own role in chapter 4.")}
  ${note(`The pictures show the real app, filled with invented people. No real patient appears in this guide. Open the app at <a href="https://rhms-village-clinic.onrender.com">rhms-village-clinic.onrender.com</a>.`)}`);

/* 2. Features */
const feature = (name, title, text, picture, color = "teal", kind = "") => `<div class="feature c-${color}"><div class="pic ${kind}"><img src="img/${picture}.jpg" alt="${title}" loading="lazy"></div><h4><span class="chip">${icon(name, 18)}</span>${title}</h4><p>${text}</p></div>`;
const grid = (...items) => `<div class="features">${items.join("")}</div>`;
page("features", "Key features at a glance", `${opener("features")}${grid(
  feature("calendar", "Online booking", "Pick a doctor, a day and a free time.", "book-2", "teal", "tall"),
  feature("bell", "Reminders", "Visits, doses and refills, sent by themselves.", "notifications-phone", "amber", "tall"),
  feature("family", "Family accounts", "One phone for children and parents.", "family-3", "rose", "tall"),
  feature("chart", "Health tracking", "Blood pressure, sugar and weight over time.", "health-chart", "blue", "tall"),
  feature("language", "English and Tamil", "Every screen and message in both.", "home-tamil", "violet", "tall"),
  feature("pill", "Today's medicines", "Tap Taken after each dose.", "medicines-phone", "teal", "tall"),
)}`, { lead: "For patients." });
page("features", "Features for the clinic", grid(
  feature("qr", "QR check-in", "Scan the patient's card and give a token.", "checkin-1", "amber"),
  feature("screen", "Waiting-room screen", "Shows whose turn it is.", "waiting-room", "teal"),
  feature("stethoscope", "Consultation desk", "Notes, medicines and lab tests in one form.", "consult-2", "blue"),
  feature("file", "Prescriptions", "A clean PDF, and the pharmacy sees it at once.", "consult-5", "violet"),
  feature("timeline", "Medical timeline", "The patient's whole history, in order.", "record-timeline", "teal"),
  feature("rupee", "Billing", "Bills, receipts and UPI payments.", "billing-3", "amber"),
  feature("flask", "Laboratory", "Test requests and results.", "laboratory", "blue"),
  feature("calendar", "Calendar", "The clinic's day, week and month.", "calendar", "rose"),
), { lead: "For doctors and reception.", cls: "tight" });
page("features", "Features for running it", grid(
  feature("bars", "Clinic overview", "Visits, income and missed appointments.", "insights", "teal"),
  feature("mail", "Message Center", "Every message sent, with its result.", "messages-1", "blue"),
  feature("megaphone", "Announcements", "Tell everyone, or one village.", "announcement", "amber"),
  feature("chart", "Analytics", "Charts by department, doctor and illness.", "analytics", "violet"),
  feature("file", "Reports", "Ready reports to save or print.", "reports", "rose"),
  feature("star", "Patient feedback", "Ratings after each visit.", "feedback", "amber"),
  feature("user", "Staff accounts", "Add people and set what they may see.", "staff", "teal"),
  feature("moon", "Light and dark", "Easy on the eyes at night.", "home-dark", "blue", "part"),
), { lead: "For the administrator.", cls: "tight" });

/* 3. How it works */
page("how", "How it works", `${opener("how")}
  ${flow()}
  ${h3("A real example")}
  <p>Selvi feels unwell. She books a visit on her phone and gets a confirmation. The evening before, a reminder arrives. At the clinic, reception scans her card and gives her a token. The doctor writes a prescription and sets a date to come back. From that evening, her phone tells her when to take each medicine. Two days before the tablets run out, it reminds her about the refill.</p>
  ${tip("Nobody at the clinic has to remember to send anything. The app checks what is due and sends it.")}`, { lead: "One visit, from booking to follow-up." });

/* 4. User guides */
page("users", "User guides", `${opener("users")}
  <p class="lead">Find your role below. In each picture, an orange box marks what to press, and its number matches the step beside it.</p>
  <div class="paths">
    <div class="c-rose">${icon("user", 26)}<h4>Patient</h4><ul><li><a href="#signup">Sign up and sign in</a></li><li><a href="#booking">Book a visit</a></li><li><a href="#prescriptions">Prescriptions and medicines</a></li><li><a href="#reminders">Reminders</a></li><li><a href="#card">Clinic card</a></li><li><a href="#family">Family</a></li><li><a href="#health">Health tracking</a></li><li><a href="#language">Language</a></li></ul></div>
    <div class="c-amber">${icon("desk", 26)}<h4>Reception</h4><ul><li><a href="#desk">Your home page</a></li><li><a href="#checkin">QR check-in</a></li><li><a href="#queue">Queue and screen</a></li><li><a href="#appointments">Appointments</a></li><li><a href="#billing">Billing</a></li><li><a href="#reports">Reports</a></li></ul></div>
    <div class="c-teal">${icon("stethoscope", 26)}<h4>Doctor</h4><ul><li><a href="#doctor">Your day</a></li><li><a href="#visit">Write a visit</a></li><li><a href="#prescribe">Prescribe</a></li><li><a href="#next-visit">Next visit date</a></li><li><a href="#record">Patient record</a></li></ul></div>
    <div class="c-violet">${icon("gear", 26)}<h4>Administrator</h4><ul><li><a href="#analytics">Overview and analytics</a></li><li><a href="#message-center">Message Center</a></li><li><a href="#wording">Wording and announcements</a></li><li><a href="#staff">Staff and settings</a></li></ul></div>
  </div>
  ${note("Staff do not sign up. The administrator makes their account and gives them a first password.")}`, { lead: "Step by step, for every role." });

const patient = role("user", "Patient", "rose");
const reception = role("desk", "Reception", "amber");
const doctor = role("stethoscope", "Doctor", "teal");
const admin = role("gear", "Administrator", "violet");

page("users", "Sign up", `${patient}${row(phone("signup-1", { from: 1, cap: "Who you are" }), phone("signup-2", { from: 4, cap: "Password and agreement" }), phone("signup-3", { from: 7, cap: "The code" }))}
  ${steps(["Open the site and tap <b>Sign up</b>. Type your name, gender and date of birth.", "Type your mobile number.", "Add your email. The code is sent there.", "Choose a password you do not use elsewhere.", "Read the notice and tick the box.", "Tap <b>Continue</b>.", "Type the 6-digit code. It works for 10 minutes.", "Tap the button to create the account."])}
  ${tip("If the clinic already registered you, ask reception to connect your record, so that you do not get two.")}`, { id: "signup" });

page("users", "Sign in", `${patient}${row(phone("login-phone", { from: 1, cap: "The sign-in page" }), phone("first-home-phone", { cap: "Your home page, the first time" }))}
  ${steps(["Type your phone number or email.", "Type your password.", "Tap <b>Sign in</b>.", "Forgot the password? Tap <b>One-time code</b> to get in with a code."])}
  ${important("Never share a code. Clinic staff will not ask you for it.")}`, { id: "signin" });

page("users", "Book a visit", `${patient}${row(phone("book-1", { from: 1, cap: "Open Visits" }), phone("book-2", { from: 2, cap: "Doctor, day, time" }), phone("book-3", { from: 5, cap: "Your reason" }), phone("book-4", { from: 7, cap: "Booked" }))}
  ${steps(["Tap <b>Visits</b> at the bottom, then <b>Book a visit</b>.", "Choose a doctor.", "Choose a day.", "Choose a free time. Taken times are grey.", "Write why you are coming.", "Tap <b>Book this time</b>.", "Your visit is in the list, and a message confirms it.", "Plans changed? Tap <b>Cancel</b>, up to one hour before."])}
  ${await film("booking", "Booking a visit", 21)}`, { id: "booking" });

page("users", "Prescriptions and medicines", `${patient}${row(phone("prescriptions-phone", { from: 1, cap: "My record, Prescriptions" }), phone("medicines-phone", { cap: "Home, Today's medicines" }), phone("timeline-phone", { cap: "My record, Timeline" }))}
  ${steps(["Open <b>My record</b>, then <b>Prescriptions</b>. Tap <b>Download prescription</b> to save it as a PDF.", "On the home page, tap <b>Taken</b> after each dose. Pressed by mistake? Tap Undo.", "The <b>Timeline</b> tab shows every visit, report and medicine in order."])}
  ${tip("Your doctor can see which doses you took. It helps them judge whether a medicine is working.")}`, { id: "prescriptions" });

page("users", "Reminders", `${patient}${row(phone("notifications-phone", { cap: "The bell: everything sent to you" }), phone("reminder-settings", { cap: "Settings: choose what you get" }))}
  ${steps(["Tap the <b>bell</b> at the top to read your messages.", "Open <b>Settings</b> and look for <b>Which reminders</b>. Turn each kind on or off.", "Choose how you want them: in the app, by email, SMS or WhatsApp."])}
  ${note("Reminders pause from 9 PM to 7 AM so that they do not wake you. Only sign-in codes come at night.")}
  <p>Chapter 5 lists every message and when it is sent.</p>`, { id: "reminders" });

page("users", "Your clinic card", `${patient}${cols(phone("card-phone", { from: 1, cap: "Home, My clinic card" }), `${steps(["Tap <b>Show large</b> to fill the screen with your card.", "Show the square code at reception. They scan it and you get a token.", "Your token and the number of people ahead of you appear on your home page."])}
  ${tip("No smartphone? Your patient ID or phone number works just as well at the desk.")}${note("The square code holds only a card number. It shows nothing about your health.")}`)}`, { id: "card" });

page("users", "Family accounts", `${patient}${row(phone("family-1", { from: 1, cap: "The Family page" }), phone("family-2", { from: 3, cap: "Add a person" }), phone("family-3", { from: 5, cap: "Switch person" }))}
  ${steps(["Open <b>Family</b> and tap <b>Add family member</b>.", "Tap <b>View record</b> to open someone's record.", "Choose <b>New person</b>, or link someone the clinic already knows.", "Type their name and details.", "Use the button at the top of any page to switch person. You can then book for them."])}
  ${note("To link a person who is already a patient, the clinic checks and approves it first. This keeps strangers out of their record.")}`, { id: "family" });

page("users", "Health tracking", `${patient}${row(phone("health-1", { from: 1, cap: "My health" }), phone("health-2", { cap: "Write a reading" }), phone("health-chart", { cap: "The chart over time" }))}
  ${steps(["Open <b>Health</b> and tap <b>Add a reading</b>.", "Choose blood pressure, sugar, weight, temperature or pulse. Type the number and save.", "Look at the chart for a week, a month or three months. The doctor sees the same one."])}
  ${important("The app says when a reading is outside the usual range. It does not replace a doctor. If you feel very ill, go to the clinic or call 108.")}`, { id: "health" });

page("users", "Language and colours", `${patient}${row(phone("language-1", { from: 1, cap: "Settings, Language" }), phone("home-tamil", { cap: "The same home page in Tamil" }), phone("home-dark", { cap: "Dark colours" }))}
  ${steps(["Open <b>Settings</b> and tap <b>தமிழ்</b> or <b>English</b>. The whole app changes at once.", "Your messages and emails follow the same choice.", "The <b>screen button</b> at the top switches between light and dark."])}
  <p class="tamil" lang="ta">மொழியை எப்போது வேண்டுமானாலும் மாற்றலாம்.<small>You can change the language at any time.</small></p>`, { id: "language" });

page("users", "Reports, bills and feedback", `${patient}${row(phone("reports-phone", { cap: "My record, Reports" }), phone("bills-phone", { cap: "Bills" }), phone("feedback-phone", { cap: "Feedback" }))}
  ${steps(["<b>Reports</b> holds results from the clinic. You can also add a photo or PDF of an outside report.", "<b>Bills</b> shows what is paid and what is due, with a receipt for each payment.", "<b>Feedback</b> lets you give stars and a comment after a visit."])}
  ${tip("Add outside reports here too. The doctor can open them during your next visit.")}`, { id: "patient-reports" });

page("users", "Reception: your home page", `${reception}${shot("desk-home", { from: 1, cap: "The front desk" })}
  ${steps(["Press <b>Check in a patient</b> when someone arrives.", "<b>Waiting now</b> shows how many people are in the queue."])}
  ${h3("A new patient")}
  ${shot("register", { from: 3, cap: "Register patient" })}
  ${steps(["Open <b>Register patient</b> and type the name.", "Add the phone number, village and any allergies, then save. The patient ID is made for you."], 3)}`, { id: "desk", cls: "dense" });

page("users", "QR check-in", `${reception}${shot("checkin-1", { from: 1, cap: "Find the patient" })}
  ${row(shot("checkin-2", { zoom: PAGE, from: 4, cap: "Give a token" }), shot("checkin-3", { zoom: PAGE, from: 7, cap: "The token" }))}
  ${steps(["Type a card code, patient ID or phone number.", "Press <b>Find</b>.", "Or press <b>Scan card</b> and hold the patient's code to the camera.", "Choose the doctor.", "Write the reason for the visit.", "Press <b>Give token</b>.", "Press <b>Print</b> if the patient wants the token on paper.", "Press <b>Next patient</b> to start again."])}`, { id: "checkin", cls: "dense" });

page("users", "The queue and the waiting-room screen", `${reception}${shot("queue", { zoom: PAGE, from: 1, cap: "The queue: everyone who has checked in today" })}
  ${shot("waiting-room", { cap: "The screen for a TV in the waiting room" })}
  ${steps(["The list shows who is waiting, who is with a doctor and who has finished. Call the next patient from here.", "Open the page <b>/display</b> on a TV or tablet. It changes by itself when someone is called."])}
  ${note("The waiting-room screen shows token numbers only, never names.")}`, { id: "queue", cls: "dense" });

page("users", "Appointments and calendar", `${reception}${shot("appointments", { cap: "Appointments: search, confirm, move or cancel" })}
  ${shot("calendar", { cap: "Calendar: the same appointments by date" })}
  <p>Bookings from phones appear here at once. When reception moves or cancels an appointment, the patient gets a message about it.</p>`, { id: "appointments", cls: "dense" });

page("users", "Billing", `${reception}${row(shot("billing-1", { zoom: PAGE, from: 1, cap: "The Billing page" }), shot("billing-2", { zoom: DIALOG, from: 3, cap: "Make a bill" }))}
  ${row(shot("billing-3", { zoom: DIALOG, from: 5, cap: "Take the payment" }), shot("billing-4", { zoom: DIALOG, cap: "Paid, with a receipt" }))}
  ${steps(["Press <b>New bill</b>.", "For a bill that is already there, press <b>Take payment</b>.", "Choose the patient, then add items from the price list.", "Press <b>Make bill</b>.", "Choose cash, card or UPI. For UPI, the patient scans a code on the screen.", "Press the <b>Record</b> button. The receipt can be printed, and a copy goes to the patient."])}
  ${important("The app writes down payments. It does not move money. For UPI, check that the money arrived before you press Record.")}`, { id: "billing" });

page("users", "Reports", `${reception}${shot("reports", { from: 1, cap: "The Reports page" })}
  ${steps(["Choose a ready report and press <b>Use template</b>.", "Pick the dates, then save it or print it."])}
  ${shot("patients", { cap: "Patients: search by name, phone, village or ID" })}`, { id: "reports", cls: "dense" });

page("users", "Doctor: your day", `${doctor}${shot("doctor-home", { from: 1, cap: "The doctor's home page" })}
  ${steps(["<b>Still to see today</b>: how many patients are left.", "<b>Follow-ups this week</b>: people due to come back.", "<b>Missed visits</b>: people who did not come, so that someone can call them."])}
  ${shot("consult-1", { from: 4, cap: "The Consultation page" })}
  ${steps(["Open <b>Consultation</b>. Press <b>Start</b> beside the next patient."], 4)}`, { id: "doctor", cls: "dense" });

page("users", "Write a visit", `${doctor}${shot("consult-2", { zoom: PAGE, from: 1, cap: "Notes and measurements" })}
  ${steps(["Write the main complaint and the symptoms.", "Type the measurements: blood pressure, pulse, temperature, oxygen and weight.", "Write the diagnosis and your advice."])}
  ${shot("consult-3", { zoom: PAGE, from: 4, cap: "Medicines" })}
  ${steps(["Press <b>Add medicine</b> and type its name.", "Say for how many days.", "Tick when to take it: morning, afternoon or night, before or after food."], 4)}`, { id: "visit", cls: "dense" });

page("users", "Prescribe and finish", `${doctor}${shot("consult-4", { zoom: PAGE, from: 1, cap: "The end of the form" })}
  ${steps(["Leave <b>Send the patient reminders</b> ticked. The patient is told when each dose is due.", "Press <b>Finish visit</b>. The pharmacy and laboratory see their part at once."])}
  ${shot("consult-5", { zoom: PAGE, from: 3, cap: "The visit is finished" })}
  ${steps(["Press <b>Set next visit</b> to choose a date.", "Press <b>Download prescription</b> for the PDF."], 3)}`, { id: "prescribe", cls: "dense" });

page("users", "Set the next visit", `${doctor}${shot("next-visit", { zoom: [20, 8, 60, 84], from: 1, cap: "Next visit" })}
  ${steps(["Choose the date and time, and write the reason.", "Press <b>Schedule visit</b>. The patient sees it on their phone. Reminders go out the evening before and that morning."])}
  ${await film("doctor-prescription", "Prescribing, with a next visit date", 26)}
  ${tip("If the patient does not come, the app marks the visit as missed that evening and tells you.")}`, { id: "next-visit" });

page("users", "The patient record", `${doctor}${shot("record-overview", { cap: "Overview: allergies, conditions and latest readings" })}
  ${row(shot("care-plan", { zoom: PAGE, cap: "Next visits and medicine plans" }), shot("record-timeline", { zoom: PAGE, cap: "Timeline: the full history" }))}
  ${row(shot("pharmacy", { zoom: PAGE, cap: "Pharmacy: medicines to hand out" }), shot("laboratory", { zoom: PAGE, cap: "Laboratory: requests and results" }))}
  <p>Search for a patient at the top of any page. Pharmacy and laboratory staff work from the doctor's entries, so nothing is written twice.</p>`, { id: "record", cls: "dense" });

page("users", "Administrator: overview and analytics", `${admin}${shot("insights", { from: 1, cap: "Clinic overview" })}
  ${steps(["Choose the period: 7, 30 or 90 days.", "See visits per day, income, busy hours and missed appointments."])}
  ${shot("analytics", { cap: "Analytics: more charts, by department, doctor, medicine and illness" })}`, { id: "analytics", cls: "dense" });

page("users", "Message Center", `${admin}${shot("messages-1", { from: 1, cap: "Message Center" })}
  ${steps(["<b>Sent messages</b> lists everything the app has sent.", "<b>Delivery rate</b> shows how many arrived.", "<b>Connections</b> shows which services are switched on."])}
  ${shot("messages-log", { cap: "Each message, with its result. A failed one can be sent again." })}
  ${await film("message-center", "The Message Center", 30)}`, { id: "message-center", cls: "dense" });

page("users", "Wording and announcements", `${admin}${row(shot("templates-1", { zoom: PAGE, from: 1, cap: "Message wording" }), shot("templates-2", { zoom: [14, 0, 72, 100], from: 2, cap: "Edit with a live preview" }))}
  ${steps(["Choose a channel and a language, then press <b>Edit</b>.", "Change the words. The preview shows what the patient will see."])}
  ${shot("announcement", { zoom: DIALOG, from: 3, cap: "New announcement" })}
  ${steps(["Write a title.", "Write the message. Choose everyone, or one village, and send it now or later."], 3)}`, { id: "wording", cls: "dense" });

page("users", "Staff and settings", `${admin}${shot("staff", { from: 1, cap: "Staff accounts" })}
  ${steps(["Press <b>Add staff member</b>. Choose their role, which decides what they can see.", "Press <b>Edit</b> to change details, or to switch off the account of someone who leaves.", "Press <b>New password</b> if someone is locked out."])}
  ${row(shot("staff-add", { zoom: DIALOG, cap: "Add a staff member" }), shot("clinic-settings", { zoom: PAGE, cap: "Clinic name, address and hours" }))}
  ${important("Give each person their own account. The app keeps a list of who changed what.")}`, { id: "staff", cls: "dense" });

/* 5. Messages */
page("messages", "Automatic messages", `${opener("messages")}
  <p class="lead">The app watches the calendar and the medicine plans. When something is due, it writes the message in the patient's language and sends it.</p>
  ${cards([
    ["bell", "In the app", "The bell on every page. Always on.", "teal"],
    ["phone", "Phone notification", "On devices where the patient allows it.", "violet"],
    ["mail", "Email", "Working on the live site today.", "blue"],
    ["chat", "SMS and WhatsApp", "Built in. They start when the clinic connects a Twilio account.", "amber"],
  ], "two")}
  ${h3("The rules it follows")}
  ${bullets(["Quiet hours are 9 PM to 7 AM. Messages wait until morning. Only sign-in codes are sent at night.", "If a message fails, the app tries up to three times. If email fails, it can use SMS.", "Every email and SMS says how to stop them.", "SMS text holds only what is needed, such as the doctor's name and the time.", "The same reminder is never sent twice."])}`, { lead: "What is sent, and when." });

page("messages", "When each message is sent", `${messageTimeline()}`, { lead: "Follow one patient, from the first day to the next year.", id: "message-times" });

page("messages", "Real emails from the app", `<div class="mails">${shot("mail-your-code-is", { kind: "mail", cap: "The sign-up code" })}${shot("mail-welcome-to-phc-kalguddapatti", { kind: "mail", cap: "Welcome" })}${shot("mail-appointment-confirmed", { kind: "mail", cap: "Appointment confirmed" })}${shot("mail-clinic-visit-tomorrow", { kind: "mail", cap: "The reminder, the evening before" })}</div>
  <p>The app wrote these emails while this guide was being made. The patient is invented.</p>`, { lead: "Short, clear, and with one button." });

page("messages", "Notifications and the reminder log", `${cols(phone("notifications-phone", { cap: "What the patient sees" }), `${await film("reminder", "A reminder arrives", 20)}${note("For the film, the clock was moved to 6 PM on the day before the visit. The reminder itself is real.")}`, "phone-left")}
  ${shot("reminder-log", { cap: "What the clinic sees: every reminder, and whether it was sent. “Simulated” marks reminders sent early for this guide, by moving the clock forward." })}`, { id: "reminder-film" });

/* 6. Devices */
const trio = (name, cap) => `<div class="trio">${shot(name, { cap: "Computer" })}<div>${tablet(`${name}-tablet`, { cap: "Tablet" })}${phone(`${name}-phone`, { cap: "Phone" })}</div></div><p class="center">${cap}</p>`;
page("devices", "Works on every device", `${opener("devices")}${trio("home", "The patient's home page. The same information, arranged to fit each screen.")}`, { lead: "One app for phone, tablet and computer." });
page("devices", "Staff screens on every device", `${trio("insights", "The clinic overview: charts side by side on a computer, one below the other on a phone.")}
  ${tip("On a phone, the main pages are buttons at the bottom. On a computer, they are in a menu on the left.")}`);

const menu = (title, lines, hot, browser) => `<div class="os"><p>${title}</p><div class="osphone ${browser}"><img src="img/landing-phone.jpg" alt="The site in a phone browser" loading="lazy"><div class="osmenu">${lines.map((line, index) => `<span${index === hot ? ' class="hot"' : ""}>${line}</span>`).join("")}</div></div></div>`;
const homeIcon = `<div class="os"><p>Done</p><div class="osphone wall"><div class="oslogo"><img src="img/app-icon.png" alt="The RHMS icon"><span>RHMS</span></div></div></div>`;
page("devices", "Install it like an app", `<p>No app store is needed. Installing takes a few seconds and hardly any space.</p>
  <h3>${icon("phone", 18)} Android, in Chrome</h3>
  <div class="install"><div class="oses">${menu("Tap ⋮", ["New tab", "Bookmarks", "Add to Home screen", "Settings"], 2, "chrome")}${menu("Confirm", ["<b>Install app</b>", "RHMS", "Install"], 2, "ask")}${homeIcon}</div>${steps(["Open the site in Chrome.", "Tap the <b>three dots</b>, then <b>Add to Home screen</b>.", "Tap <b>Install</b>. The icon appears with your other apps."])}</div>
  <h3>${icon("phone", 18)} iPhone, in Safari</h3>
  <div class="install"><div class="oses">${menu("Tap Share", ["Copy", "Add Bookmark", "Add to Home Screen", "Print"], 2, "safari")}${menu("Confirm", ["<b>Add to Home Screen</b>", "RHMS", "Add"], 2, "ask")}${homeIcon}</div>${steps(["Open the site in Safari.", "Tap the <b>Share</b> button, then <b>Add to Home Screen</b>.", "Tap <b>Add</b>. Open RHMS from its icon."])}</div>
  ${note(`The page <a href="https://rhms-village-clinic.onrender.com/download">rhms-village-clinic.onrender.com/download</a> shows the right steps for your device, Windows and Mac included, and has the Android app file (APK).`, "tip")}
  ${note("The phone's own menus are drawn here, and their words can differ a little between phones. The app screens are real.")}`, { id: "install" });
page("devices", "The installed app", `${await film("install", "Installing the app", 19)}
  ${cols(phone("offline-phone", { cap: "No internet: a clear notice at the top" }), `${h3("What you gain")}${bullets(["Opens full screen, from its own icon.", "Opens faster, because its parts are kept on the phone.", "Still opens when the internet is down. New information loads when it is back.", "Can show notifications, once you allow them in Settings.", "Updates itself. There is nothing to download again."])}${note("On an iPhone, notifications work only after you add the app to the home screen.")}`)}`, { id: "installed" });

/* 7. Timeline */
page("timeline", "Project timeline", `${opener("timeline")}${gantt()}
  ${note("The dates come from the project's git history. A bar starts at the previous save and ends when the work was saved. It shows a window, not the hours spent.")}
  ${h3("Three stages")}
  ${cards([["file", "First version", "The first complete version, and the fixes that let it start on a hosting service.", "teal"], ["phone", "Patient app", "Reminders, family accounts, Tamil, health tracking and a new design.", "blue"], ["cloud", "Full clinic, live", "Everything on the database, messages, billing, every device, online.", "amber"]], "three")}`, { lead: "August to December 2026." });
page("timeline", "Release day", `${sameDay()}
  ${note("These are the times when each piece was saved to git, not how long it took.")}`, { lead: "30 December 2026, hour by hour." });

/* 8. Technology */
page("technology", "Technology and architecture", `${opener("technology")}
  <p class="lead">Think of a restaurant. The website is the dining room, the server is the kitchen, and the database is the store room.</p>
  ${architecture()}`, { lead: "How the parts fit together." });
page("technology", "What each part does", `<table><thead><tr><th>Part</th><th>Made with</th><th>In plain words</th></tr></thead><tbody>
  <tr><td>Website and app</td><td>React, Vite, Tailwind CSS</td><td>The screens you see and touch.</td></tr>
  <tr><td>Server</td><td>Node.js, Express</td><td>Checks who you are, applies the clinic's rules and answers the screens.</td></tr>
  <tr><td>Database</td><td>MongoDB Atlas</td><td>Remembers patients, visits, messages and files.</td></tr>
  <tr><td>Job queue</td><td>Kept in the database</td><td>A to-do list of messages. Nothing is lost if the server restarts.</td></tr>
  <tr><td>Live updates</td><td>Socket.IO</td><td>Moves the queue and the bell without reloading the page.</td></tr>
  <tr><td>Email</td><td>Brevo</td><td>Delivers emails and reports back whether they arrived.</td></tr>
  <tr><td>SMS, WhatsApp</td><td>Twilio</td><td>Ready in the app. Waiting for the clinic's account.</td></tr>
  <tr><td>Hosting</td><td>Render</td><td>The computers on the internet that run the site.</td></tr>
  <tr><td>Automatic checks</td><td>GitHub Actions, Playwright</td><td>A robot uses the app after each change. If something breaks, the change does not go live.</td></tr>
  </tbody></table>
  ${h3("How a change reaches the live site")}
  <div class="chain"><span>${icon("file")}Code is saved to GitHub</span><i></i><span>${icon("check")}Automatic checks run</span><i></i><span>${icon("database")}The database is updated</span><i></i><span>${icon("cloud")}The new version goes live</span></div>
  ${note("The database changes only through numbered steps, called migrations. Each one can be repeated or undone.")}`);
page("technology", "The database, simplified", `${databaseMap()}
  <p>The full database has 63 collections, or lists. This picture shows the ones that matter most. Every line leads back to the patient, so a record can always be put together in full.</p>
  ${h3("What is saved when Selvi books a visit")}
  ${steps(["An <b>appointment</b> with the doctor, the day and the time.", "A <b>message</b> in the to-do list, which confirms the booking.", "A <b>reminder</b> when the visit comes near.", "After she sees the doctor: a <b>visit</b>, a <b>prescription</b>, and a <b>dose</b> for each time she takes a tablet.", "At the desk: a <b>bill</b> and its receipt."])}
  ${tip(`Developers can read every field in <a href="https://github.com/Poornesh2006/Poornesh2006-Rural-Health-Management-System-RHMS-MERN-Stack/blob/main/docs/DATABASE.md">docs/DATABASE.md</a> in the project's repository.`)}`);

/* 9. Security */
page("security", "Security and privacy", `${opener("security")}
  <p class="lead">Health details are personal. The app is built so that each person sees only what they should.</p>
  ${cards([
    ["key", "Passwords are scrambled", "They are stored in a form nobody can read back, not even the administrator.", "teal"],
    ["user", "A role for each person", "Reception, doctor and patient each get their own screens. The server checks every request.", "blue"],
    ["lock", "Private connection", "Everything between your phone and the clinic is encrypted.", "violet"],
    ["clock", "Codes that expire", "A sign-up code works once, for 10 minutes, with five tries.", "amber"],
    ["shield", "Guessing is blocked", "After eight sign-in tries, the app makes you wait up to 15 minutes.", "rose"],
    ["timeline", "Changes are recorded", "The app keeps a list of who did what, and when.", "teal"],
    ["file", "Nothing vanishes", "A deleted medical record is hidden, not destroyed. The administrator can restore it.", "blue"],
    ["mail", "Careful messages", "An SMS never carries a diagnosis or a test result.", "amber"],
  ], "two")}
  ${important("Passwords and service keys are kept outside the program code. They are not in this guide or in the public repository.")}`, { lead: "How patient details are protected." });

/* 10. Results */
page("results", "Results", `${opener("results")}
  <p class="lead">Lighthouse is Google's tool for judging websites. It gives marks out of 100.</p>
  ${scoreRings()}
  <p>Measured on the live site on 30 December 2026. The other three marks (accessibility, good practice, and search) were <b>100</b> on every page measured, on phones and computers.</p>`, { lead: "Speed scores." });
page("results", "Device checks", `<div class="big"><div><b>273</b><span>checks passed, none failed</span></div><div><b>11</b><span>device setups, plus Firefox</span></div><div><b>24</b><span>screens on each one</span></div></div>
  <table class="slim"><thead><tr><th>Device setup</th><th>Browser engine</th><th>Result</th></tr></thead><tbody>
  ${[["Small Android phone (360 × 640)", "Chrome"], ["Google Pixel", "Chrome"], ["iPhone SE", "Safari"], ["iPhone 15 Pro", "Safari"], ["iPhone 15 Pro, sideways", "Safari"], ["iPad", "Safari"], ["iPad, sideways", "Safari"], ["Android tablet", "Chrome"], ["Laptop", "Chrome"], ["Laptop", "Safari"], ["Large monitor (2560 × 1440)", "Chrome"], ["Laptop, checked on GitHub", "Firefox"]].map(([device, engine]) => `<tr><td>${device}</td><td>${engine}</td><td class="ok">${icon("check", 15)} Passed</td></tr>`).join("")}
  </tbody></table>
  <p>Each setup opens 24 screens across the roles. It looks for errors, cut-off text, and buttons that are too small to tap. Nine more checks go through whole tasks, such as signing up and booking.</p>
  ${note("Run on 30 December 2026. These setups imitate each device on a computer, using the browser engines. They were not run on physical phones. Firefox runs on GitHub's computers, and its checks are not part of the 273.")}`);
page("results", "Feature checklist", `<div class="check">${[
  ["Patients", ["Sign up with a code", "Book and cancel visits", "Prescriptions as PDF", "Medicine list with Taken", "Family accounts", "Health readings and charts", "Reports, bills and feedback", "English and Tamil", "Light and dark colours"]],
  ["Clinic", ["QR check-in and tokens", "Live queue and waiting-room screen", "Consultation desk", "Next visit dates", "Pharmacy and laboratory", "Billing, receipts and UPI code", "Referral letters", "Vaccination records", "Calendar and reports"]],
  ["Administrator", ["Clinic overview and analytics", "Staff accounts and roles", "Message Center", "Wording in two languages", "Announcements", "Record of changes", "Archive and restore"]],
  ["Under the hood", ["Automatic reminders", "Email on the live site", "Installable app", "Opens without internet", "Automatic checks on each change", "Database changes in numbered steps", "Live on the internet"]],
].map(([title, items]) => `<div><h3>${title}</h3>${bullets(items)}</div>`).join("")}</div>
  <aside class="note warn">${icon("clock", 22)}<div><b>Waiting.</b> SMS and WhatsApp are built, but no message goes out until the clinic adds a Twilio account.</div></aside>`);

/* 11. Future */
page("future", "Future ideas", `${opener("future")}
  ${cards([
    ["chat", "Voice reminders", "A phone call in Tamil, for people who do not read messages.", "rose"],
    ["screen", "Video visits", "Talk to the doctor without travelling.", "blue"],
    ["language", "More languages", "Telugu, Kannada, Malayalam and Hindi. Each needs one new file of words.", "violet"],
    ["rupee", "Online payment", "Pay a bill inside the app, with the payment confirmed by itself.", "amber"],
    ["heart", "Readings from devices", "Blood pressure and sugar straight from a Bluetooth meter.", "teal"],
    ["cloud", "Work without internet", "Let health workers save visits offline and send them later.", "blue"],
    ["shield", "ABHA health ID", "Connect to India's national health account.", "teal"],
    ["family", "Many clinics", "One system for several villages, with a shared overview.", "rose"],
  ], "two")}
  <p>These are ideas. None of them is in the app yet.</p>`, { lead: "What could come next." });

/* 12. FAQ */
const faq = (items) => `<dl class="faq">${items.map(([question, answer]) => `<div><dt>${question}</dt><dd>${answer}</dd></div>`).join("")}</dl>`;
page("faq", "Questions and troubleshooting", `${opener("faq")}${h3("Questions")}${faq([
  ["Does it cost anything to use?", "No. Patients pay nothing for the app. The site runs on free hosting plans."],
  ["Do I need to install it?", "No. It works in any modern browser. Installing only makes it quicker to open."],
  ["Can my parents use my phone?", "Yes. Add them under Family and switch between people at the top."],
  ["Who can see my records?", "You, anyone you share with as family, and the clinic staff who treat you."],
  ["Can I stop the messages?", "Yes. Turn them off in Settings, or use the link at the end of any email."],
  ["Is there a user guide in Tamil?", "The app and its messages are in Tamil. This guide is in English for now."],
])}`, { lead: "Quick answers." });
page("faq", "If something goes wrong", `<table><thead><tr><th>What you see</th><th>What to do</th></tr></thead><tbody>
  <tr><td>The first page takes about a minute</td><td>The free server was asleep. Wait, and it will open. After that it is quick.</td></tr>
  <tr><td>The code does not arrive</td><td>Look in the spam folder. Check the email address. Wait a minute, then ask for a new code.</td></tr>
  <tr><td>“Too many sign-in attempts”</td><td>Wait 15 minutes, or sign in with a one-time code.</td></tr>
  <tr><td>“You are offline”</td><td>Check mobile data or Wi-Fi. The page loads again when the internet is back.</td></tr>
  <tr><td>No free times for a doctor</td><td>That doctor is full or away on that day. Try the next day or another doctor.</td></tr>
  <tr><td>A reminder came at 7 in the morning</td><td>It was due during the night. The app held it until quiet hours ended.</td></tr>
  <tr><td>The camera does not open for scanning</td><td>Allow the camera in the browser, or type the patient ID.</td></tr>
  <tr><td>I cannot see a page a colleague sees</td><td>Your role does not include it. Ask the administrator.</td></tr>
  <tr><td>An old version of the app stays</td><td>Close it fully and open it again. It updates itself.</td></tr>
  <tr><td>A message shows “Failed”</td><td>Open it in the Message Center, read the reason, correct it and press <b>Send again</b>.</td></tr>
  </tbody></table>
  ${tip("Still stuck? Open <b>Help center</b> in the menu, or ask at the reception desk.")}`);

/* 13. Credits */
page("credits", "Contact and credits", `${opener("credits")}
  <div class="by"><p>${project.name}</p><h3>Project team</h3>${project.team.map((person) => `<p class="member"><b>${person.registerNumber}</b> – ${person.name}</p>`).join("")}<p>${project.department}</p></div>
  ${cards([
    ["cloud", "The live site", `<a href="https://rhms-village-clinic.onrender.com">rhms-village-clinic.onrender.com</a>`, "teal"],
    ["play", "This guide, with films", `<a href="https://rhms-village-clinic.onrender.com/guide/how-to/">rhms-village-clinic.onrender.com/guide/how-to</a>`, "amber"],
    ["file", "The code", `<a href="https://github.com/Poornesh2006/Poornesh2006-Rural-Health-Management-System-RHMS-MERN-Stack">The project on GitHub</a>`, "blue"],
    ["chat", "Contact", `Open an <a href="https://github.com/Poornesh2006/Poornesh2006-Rural-Health-Management-System-RHMS-MERN-Stack/issues">issue on GitHub</a> with a question or an idea`, "rose"],
  ], "two")}
  ${h3("The health centre in this guide")}
  <p><b data-clinic="name">${clinic.name}</b><br><span data-clinic="address">${clinic.address}</span></p>
  ${h3("With thanks to")}
  <p>React, Vite, Tailwind CSS, Node.js, Express, MongoDB, Playwright, and the Inter and Noto Sans Tamil typefaces. Hosting by Render and MongoDB Atlas, email by Brevo. Built with help from Claude Code.</p>
  <p class="small">The clinic, staff and patients in this guide are invented. Illustrations and icons were drawn for it. RHMS supports a clinic's work. It does not give medical advice.</p>`, { lead: "Who built it, and where to find it." });
