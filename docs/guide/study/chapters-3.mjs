/* Chapters 11 to 22: reminders, security, devices, checks, hosting, history, words, questions. */
import "./chapters-2.mjs"; // first, so the chapters stay in order
import { PAGE } from "../parts.mjs";
import * as draw from "./charts.mjs";
import { beside, big, chain, chapter, chapters, code, figure, film, flow, h, honest, key, lead, list, p, phone, remember, row, sample, say, shot, table, tablet, tamil, terminal, walk } from "./kit.mjs";
import { groups, questionBlocks, rapidBlocks, total } from "./questions.mjs";

const TOP = [0, 5.5, 100, 47], FORM = TOP;

/* ---------------------------------------------------------------- 11 */
chapter("reminders", "Reminders, end to end", "From the doctor's click to the patient's phone", "messages", "amber", [
  lead("Reminders are the heart of RHMS. Nobody has to remember to send them: a job looks every **60 seconds** and sends what is due."),
  h("A day of reminders"),
  figure(draw.dayClock(), "The normal times in the clinic's time zone, Asia/Kolkata. They are set in backend/src/constants/reminders.js."),
  h("When each reminder is made"),
  table(["Reminder", "Made when", "Not sent if"], [
    ["Visit, the day before", "6 PM on the day before", "The visit was moved or cancelled"],
    ["Visit, that morning", "7 AM on the day", "The visit was moved or cancelled"],
    ["Medicine dose", "At the dose time: 8 AM, 1 PM and 8 PM, unless the patient changes them", "Already taken, medicine stopped, or found more than 2 hours late"],
    ["Refill", "2 days before the course ends, 9 AM", "The course is too short, or its end date changed"],
    ["Medicine pack expires", "3 days before, 9 AM", "The course ends before the expiry date"],
    ["Missed visit, to the patient", "8 PM, if no visit was recorded that day", "The patient came"],
    ["Missed visit, to the doctor", "At the same time, in the doctor's bell", "The patient came"],
    ["Check BP or sugar", "At the times in the doctor's plan", "Already measured"],
    ["Birthday wish", "9 AM", "Turned off"],
    ["Yearly check-up", "A year after the last visit, 10 AM", "Turned off"],
    ["\"How was your visit?\"", "3 hours after the visit", "Feedback was already given"],
  ], "dense"),
  h("The three steps of every round"),
  flow("reminder-life"),
  walk([
    "**Plan.** `reminder.service.js` reads next visits, appointments, doses, courses and tracking plans. For everything that is due it writes a row in `reminders` with a unique `dedupeKey`, such as `dose:<id>`. A second row with the same key is refused by the database.",
    "**Check.** After 8 PM it decides: did the patient come, or was the visit missed? A dose not marked for 3 hours becomes missed.",
    "**Deliver.** It takes one due row, locks it for 5 minutes, asks again \"is this still needed?\" and \"did the patient turn it off?\", then sends.",
  ]),
  key("The question \"is it still needed?\" is asked **twice**: when the reminder is planned, and again just before it is sent. So a cancelled visit does not send a wrong reminder."),
  await film("reminder"),
  h("From the reminder to the phone"),
  chain([["bell", "In the app", "At once", "teal"], ["phone", "Web push", "If allowed on the device", "teal"], ["mail", "Email", "Through the queue", "blue"], ["chat", "SMS, WhatsApp", "Written, not sent", "slate"], ["family", "Family manager", "With the member's name", "rose"]]),
  p("Email, SMS and WhatsApp go through the queue in `message_logs`. A worker looks every 10 seconds. Texts come from templates in the patient's own language."),
  h("When sending fails"),
  figure(draw.retryLine(), "The message queue: three tries, then the other way."),
  list(["A wrong address is a permanent error: no second try.", "If an email fails for good and a phone number is known, the same message is queued as an SMS.", "If the server crashes while sending, the 5-minute lock ends and the message is picked up again.", "The bell in the app does not need any outside company, so it always works."]),
  h("Rules that protect the patient"),
  table(["Rule", "How it works"], [
    ["Quiet hours", "No email, SMS or WhatsApp from 9 PM to 7 AM. They wait until 7 AM. Only one-time codes go at once"],
    ["Too late", "A dose message has an end time. If it would arrive too late, it is cancelled"],
    ["Choice", "The patient turns each kind and each channel on or off under Reminder settings"],
    ["Opt-out", "Every email has a link \"stop these messages\". It works without signing in. SMS texts carry it too"],
    ["Do-not-contact list", "The administrator can add a number or address. Nothing is sent to it"],
    ["Few details", "The text says when and where, not the illness"],
  ]),
  h("What the clinic can see"),
  shot("messages-log", { zoom: PAGE, cap: "Message Center: every email, SMS and push message, with its status." }),
  table(["Status", "Meaning"], [["queued", "Waits for its turn, for 7 AM, or for the next try"], ["sending", "Taken by the worker now"], ["sent", "The company accepted it"], ["delivered", "The company reported that it arrived"], ["failed", "Every try failed, or it came back"], ["not_sent", "This channel has no company connected"], ["cancelled", "No longer needed, or on the do-not-contact list"]], "dense"),
  honest("Email and app notifications work on the live site. **SMS and WhatsApp are not connected**, so the fallback SMS is only written down with the status `not_sent`. Also, the free server sleeps after 15 quiet minutes. A GitHub timer should wake it every 10 minutes, but GitHub often starts it late. So live reminders can be late."),
  say("Every minute our job looks for what is due. It writes the reminder once, checks that it is still needed, and sends it. If sending fails it tries three times. The patient chooses the language, the kind and the channel."),
  tamil(["ஒவ்வொரு நிமிடமும் வேலை ஓடி, நேரம் வந்த நினைவூட்டல்களைக் கண்டுபிடிக்கும்.", "அனுப்பும் முன் மீண்டும் சரிபார்க்கும்; ஒரே நினைவூட்டல் இருமுறை செல்லாது.", "தோல்வியானால் மூன்று முறை முயலும். இரவு 9 முதல் காலை 7 வரை செய்தி இல்லை.", "SMS, WhatsApp இன்னும் இணைக்கப்படவில்லை; மின்னஞ்சலும் செயலி அறிவிப்பும் வேலை செய்கின்றன."]),
]);

/* ---------------------------------------------------------------- 12 */
chapter("security", "Security and privacy", "Seven layers around the patient's data", "shield", "teal", [
  lead("Health data is private. RHMS does not trust one single lock. It has several layers, and each one works by itself."),
  figure(draw.layers(), "Seven layers. A request must pass all of them."),
  h("Signing in"),
  table(["Part", "What we do", "Why"], [
    ["Password", "Hashed with bcrypt, cost 12. The password itself is never stored", "A stolen database does not show passwords"],
    ["Access token", "A signed JWT, valid for 1 hour", "Short life: a stolen token soon stops working"],
    ["Refresh token", "7 days for staff, 30 days for patients. Renewed while the app is used", "People need not sign in every hour"],
    ["Device list", "The user sees the signed-in devices and can sign one out", "`requireAuth` checks the session on every request"],
    ["One-time code", "6 digits, 10 minutes, 5 tries, used once. Stored as HMAC-SHA256", "Guessing is hopeless, and the database never shows the code"],
    ["Same answer", "\"Invalid credentials\" for a wrong name and for a wrong password", "Nobody can find out who has an account"],
  ]),
  h("The check on every request"),
  code("backend/src/middlewares/auth.js", "export async function requireAuth", 30, []),
  p("The server verifies the signature, loads the user again, checks that the account is active, and that this session was not signed out. So switching off an account works **at once**, not after an hour."),
  h("Attacks, and our answer"),
  table(["Attack", "What it is", "Our protection"], [
    ["SQL injection", "SQL commands typed into a form", "There is no SQL in RHMS. The matching danger is NoSQL injection"],
    ["NoSQL injection", "Sending `{\"$ne\": null}` in place of a password", "Zod wants a text and refuses an object. A server check tries exactly this"],
    ["XSS", "JavaScript code hidden in a name", "React shows it as text. Emails are escaped. The Content-Security-Policy allows scripts only from our own site"],
    ["CSRF", "Another website uses your cookie", "We use no sign-in cookie. The token is in a header, which other sites cannot add. CORS allows only our own address"],
    ["Guessing passwords", "Thousands of tries", "Limits for each address, and slow bcrypt"],
    ["Somebody else's record", "Changing the ID in the address", "`patient-context.js` allows only the own record or a linked family member"],
    ["Bad file", "A program with the name report.pdf", "The first bytes of the file are checked; only PDF, JPG, PNG; 10 MB at most"],
    ["Clickjacking", "Our page inside another page", "`X-Frame-Options: DENY`"],
  ], "dense"),
  h("Secrets"),
  p("Keys live only in `backend/.env` on our computer and in the settings of Render. `.env` is in `.gitignore`. The file `.env.example` shows the names with empty values. The key that signs the Android app is outside the project folder."),
  h("Patient privacy"),
  list(["The waiting-room screen shows token numbers, not names.", "The QR card holds a random value, no name and no illness.", "Medical records are hidden, not erased (`deletedAt`), and an administrator can bring a patient back.", "`auditlogs` keeps who did what and when.", "Files are given only to people who may see that patient.", "A family member gets access only after a request is accepted, or by the clinic."]),
  honest("Things to say if asked: tokens are kept in the browser's localStorage, so a successful XSS attack could read them (that is why the script rules are strict). Offline drafts are not encrypted on the device. The optional field `aadhaarNumber` exists in the database but not in our form, and it is stored as plain text. Backups are encrypted (AES-256-GCM), but an administrator has to make and download them by hand. We had no outside security audit."),
  remember("**Authentication** asks: who are you? **Authorization** asks: are you allowed to do this?"),
  tamil(["கடவுச்சொல் bcrypt மூலம் மாற்றப்பட்டு சேமிக்கப்படும்; அசல் சேமிக்கப்படாது.", "ஒவ்வொரு கோரிக்கையிலும் உள்நுழைவும் பங்கும் சரிபார்க்கப்படும்.", "நோயாளி தன் பதிவையும் இணைந்த குடும்பப் பதிவையும் மட்டுமே பார்க்க முடியும்.", "ரகசிய விசைகள் .env கோப்பில் மட்டுமே; GitHub-ல் இல்லை."]),
]);

/* ---------------------------------------------------------------- 13 */
chapter("devices", "Works on all devices", "Phone, tablet, laptop, and without internet", "devices", "rose", [
  lead("There is **one** website. It fits every screen, can be installed like an app, and opens without internet."),
  figure(draw.appDevices(), "The same code runs everywhere."),
  h("Responsive design"),
  row(phone("desk-home-phone", { zoom: TOP, cap: "Phone" }), tablet("desk-home-tablet", { zoom: TOP, cap: "Tablet" }), phone("home-dark", { zoom: TOP, cap: "Dark mode" })),
  list(["Tailwind classes such as `md:` and `lg:` change the layout at certain widths.", "On a phone the side menu becomes a drawer, and wide tables scroll or become cards.", "Buttons are large enough for a thumb."]),
  h("PWA: the website that installs"),
  p("PWA means Progressive Web App. It needs three things: HTTPS, a **manifest** (name, icon, colours) and a **service worker** (a small program in the browser that keeps the app's files)."),
  code("frontend/vite.config.js", "VitePWA(", 14, []),
  table(["Device", "How to install"], [["Android, Chrome", "Open the site, tap **Install**. Or download the APK from **Get the app**"], ["iPhone, iPad", "In Safari: Share, then **Add to Home Screen**"], ["Windows, Mac", "In Chrome or Edge: the **Install** button, or the icon in the address bar"]]),
  row(phone("download-phone", { zoom: FORM, cap: "Get the app" }), phone("offline-phone", { zoom: TOP, cap: "Opened without internet" })),
  await film("install"),
  h("The APK"),
  p("The APK is a small Android app that opens our website full screen. This kind is called TWA (Trusted Web Activity). A file on our site, `assetlinks.json`, proves that the app and the site belong together. New features appear in the app without a new APK."),
  walk(["GitHub Actions builds the app from the folder `android/`.", "We sign it on our own computer with our key.", "The signed file is placed on the website, and the administrator adds the version in Settings.", "Older apps show \"Update available\"."]),
  h("Offline mode"),
  table(["Without internet", "Works?"], [["Open the app", "Yes, the files are on the device"], ["Register a patient", "Yes, it waits and is sent later"], ["Book from the desk", "Yes, it waits. If the time is taken by then, it shows a conflict"], ["Read a record", "No. Records are not kept on the device"], ["Prescriptions, billing, lab", "No, they need the internet"]]),
  honest("The APK was checked on an Android emulator, not on many real phones. iPhone and Mac were checked with the same browser engine (WebKit), not on real Apple devices. Notifications inside the APK were not checked. It is not in the Play Store or App Store."),
  tamil(["ஒரே இணையதளம் போன், டேப்லெட், மடிக்கணினி அனைத்திலும் பொருந்தும்.", "Install பொத்தான் மூலம் செயலியாக நிறுவலாம்; Android-க்கு APK கோப்பும் உண்டு.", "இணையம் இல்லாவிட்டாலும் செயலி திறக்கும்; புதிய நோயாளி பதிவு பின்னர் அனுப்பப்படும்."]),
]);

/* ---------------------------------------------------------------- 14 */
chapter("testing", "Testing", "What we check, how, and the results", "results", "blue", [
  lead("Checks run by themselves on every change. If one fails, the change does not go live."),
  figure(draw.testTowers(), "Results of the full final check, 30 December 2026. One more server check and one more address came with the backup on 31 December."),
  h("The kinds of checks"),
  table(["Kind", "Tool", "What it does", "Command"], [
    ["Server", "node:test", "40 checks on a real, separate database: sign-in, roles, booking, reminders, bills, backups", "`npm test -w backend`"],
    ["Browser journeys", "Playwright", "Signs up, books, prescribes, pays, like a person", "`npm run e2e -w frontend`"],
    ["Screens", "Playwright", "Opens every page on 12 screen sizes and looks for cut-off parts", "`npm run e2e -w frontend`"],
    ["Installed app", "Playwright", "Install button, opening offline, saved registration", "`npm run e2e -w frontend`"],
    ["Words", "own script", "Every text exists in English and Tamil", "`npm run i18n:check -w frontend`"],
    ["Database", "own script", "Migrations and indexes match the code", "`npm run db:check`"],
  ], "dense"),
  h("Examples of server checks"),
  list(["the same time can't be booked twice", "query operators in input are not run", "patients can't open staff data", "quiet hours are 9 PM to 7 AM", "a failing email is retried, then goes by SMS", "two people recording the same payment count once", "an archived patient can't sign in, and can be restored"]),
  p("These are the real names in `backend/tests/api.test.js`. Reading them is a quick way to learn the rules of the system."),
  h("Devices"),
  table(["Screen", "Size or model", "Result"], [
    ["Small Android phone", "360 × 640", "Passed"], ["iPhone SE, iPhone 15 Pro", "also sideways", "Passed"], ["Pixel 7", "Chrome engine", "Passed"], ["iPad", "also sideways", "Passed"], ["Android tablet", "Galaxy Tab S4", "Passed"], ["Laptop, Chrome engine", "1366 × 768", "Passed"], ["Laptop, Firefox", "1366 × 768, on GitHub", "Passed"], ["Laptop, Safari engine", "1440 × 900", "Passed"], ["Large monitor", "2560 × 1440", "Passed"], ["Android emulator with the APK", "installs, opens, opens offline", "Passed"],
  ], "dense"),
  p("These are simulated devices: Playwright uses the right screen size and browser engine. In total 286 browser checks passed and 4 were skipped, because they do not apply to that device."),
  h("Lighthouse"),
  p("Lighthouse is Google's tool that gives marks from 0 to 100. We ran it on the live website:"),
  big([["95–98", "Performance, phone"], ["100", "Performance, computer"], ["100", "Accessibility"], ["100", "Best practices"], ["100", "SEO"]]),
  h("Checked by hand"),
  list(["387 tries to open a page with the wrong role: none got in.", "Create, read, change and remove: 36 of 36 still correct after restarting the server.", "All migrations forwards, backwards and forwards again.", "Real emails in English and Tamil arrived."]),
  honest("There are no unit tests for each React component, no load test with many users, and no tool that measures how many lines are covered. We did not try it with real patients or in a real health centre."),
  tamil(["ஒவ்வொரு மாற்றத்திலும் சோதனைகள் தானாக ஓடும்; தவறினால் நேரலைக்குச் செல்லாது.", "40 சேவையக சோதனைகளும் 286 உலாவி சோதனைகளும் வெற்றி.", "Lighthouse: போனில் 95–98, கணினியில் 100."]),
]);

/* ---------------------------------------------------------------- 15 */
chapter("deployment", "Deployment", "Where it runs, and how to update it", "technology", "violet", [
  lead("Deployment means putting the project on the internet. We use only free plans."),
  table(["Part", "Where", "Address or name"], [["Frontend", "Render, static site", "`rhms-village-clinic.onrender.com`"], ["Backend and jobs", "Render, web service, Singapore", "`rhms-village-clinic-api.onrender.com`"], ["Database", "MongoDB Atlas, free cluster", "Address is a secret"], ["Email", "Brevo", "By its web API"], ["Code and checks", "GitHub, GitHub Actions", "Public repository"], ["APK", "On our own website", "`/download`"]]),
  h("How a change goes live"),
  figure(draw.deploy(), "Render waits for the checks. The settings are in render.yaml."),
  h("Update the live site"),
  terminal("git checkout -b feature/my-change", "git add frontend/src/pages/MyPage.jsx", "git commit -m \"Say what changed\"", "git push -u origin feature/my-change"),
  walk(["On GitHub, open a pull request.", "Wait for the green tick from **Checks**.", "Press **Merge**. Render builds both parts by itself.", "Look at the live site and at `/health/ready`."]),
  p("The server's start command is `npm run db:migrate && npm run start:backend`. So the database is brought up to date first. If a migration fails, the new version does not start."),
  h("If something is wrong"),
  list(["Render has a **Rollback** button for the last good version.", "On GitHub, **Revert** makes a new change that undoes the old one.", "`node scripts/go-live.mjs status` shows if the live parts answer."]),
  h("Environment variables"),
  p("Settings that differ between our laptop and the live server. **Names only.** The values are never in the code or in this guide."),
  table(["Group", "Names"], [
    ["Basics", "`NODE_ENV`, `PORT`, `MONGODB_URI`, `LOG_LEVEL`, `CLINIC_TIMEZONE`, `ORGANIZATION_NAME`, `FACILITY_NAME`"],
    ["Addresses", "`APP_BASE_URL`, `FRONTEND_URL`, `CORS_ORIGIN`, `TRUST_PROXY_HOPS`; in the frontend `VITE_API_URL`"],
    ["Secrets of our own", "`JWT_SECRET`, `JWT_REFRESH_SECRET`, `BACKUP_ENCRYPTION_KEY`, `JOBS_SECRET`, `MESSAGE_WEBHOOK_SECRET`"],
    ["Jobs and limits", "`RUN_JOBS_IN`, `REMINDER_TICK_SECONDS`, `REMINDER_TEST_MODE`, `REQUESTS_PER_MINUTE`"],
    ["Email", "`EMAIL_PROVIDER`, `EMAIL_FROM`, `EMAIL_FROM_NAME`, `EMAIL_REPLY_TO`, `BREVO_API_KEY`, `RESEND_API_KEY`, `SENDGRID_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`"],
    ["SMS and WhatsApp (not set)", "`SMS_PROVIDER`, `SMS_API_KEY`, `MSG91_AUTH_KEY`, `MSG91_SENDER_ID`, and names that start with `TWILIO_`, `WHATSAPP_`, `MSG91_WHATSAPP_`"],
    ["Web push", "`PUSH_PUBLIC_KEY`, `PUSH_PRIVATE_KEY`, `PUSH_SUBJECT`"],
    ["First accounts", "`SEED_STAFF_PASSWORD`, `SEED_PATIENT_PASSWORD`, and names that start with `INITIAL_ADMIN_`"],
  ], "dense"),
  honest("The free server sleeps after 15 quiet minutes. The first visit then takes up to a minute. Open the live site a few minutes before a review. The free plans also have small limits; a real clinic needs a paid plan and a daily database backup by Atlas."),
  tamil(["திரை, சேவையகம்: Render. தரவுத்தளம்: MongoDB Atlas. மின்னஞ்சல்: Brevo.", "GitHub-ல் main கிளையில் சேர்த்தால், சோதனைக்குப் பிறகு தானாக நேரலையாகும்.", "இலவச சேவையகம் 15 நிமிடத்தில் உறங்கும்; விளக்கக்காட்சிக்கு முன் தளத்தைத் திறக்கவும்."]),
]);

/* ---------------------------------------------------------------- 16 */
chapter("run", "Run it on a new laptop", "Step by step, with commands", "technology", "teal", [
  lead("About 20 to 30 minutes, mostly waiting for downloads. The commands are for Windows PowerShell; they also work on Mac and Linux, except where noted."),
  h("1. Install the tools"),
  table(["Tool", "Where", "Check"], [["Node.js 22 (LTS)", "nodejs.org", "`node --version`"], ["Git", "git-scm.com", "`git --version`"], ["MongoDB Community 7 or newer", "mongodb.com, as a Windows service", "It runs in the background"], ["VS Code", "code.visualstudio.com", "Optional"]], "dense"),
  h("2. Get the project"),
  terminal("git clone https://github.com/Poornesh2006/Poornesh2006-Rural-Health-Management-System-RHMS-MERN-Stack.git rhms", "cd rhms", "npm install"),
  h("3. Make the settings file"),
  terminal("Copy-Item backend/.env.example backend/.env"),
  p("On Mac or Linux: `cp backend/.env.example backend/.env`. Open `backend/.env` in the editor and fill in:"),
  table(["Name", "What to write"], [["`MONGODB_URI`", "`mongodb://localhost:27017/rhms`"], ["`JWT_SECRET`, `JWT_REFRESH_SECRET`, `BACKUP_ENCRYPTION_KEY`", "Three different long random texts"], ["`SEED_STAFF_PASSWORD`, `SEED_PATIENT_PASSWORD`", "Passwords that you choose for the invented accounts"]], "dense"),
  p("This command prints one long random text. Run it three times:"),
  terminal("node -e \"console.log(require('crypto').randomBytes(48).toString('hex'))\""),
  h("4. Build and fill the database"),
  terminal("npm run db:migrate", "npm run db:seed", "npm run db:check"),
  p("The last one must say **Database is up to date**."),
  h("5. Start it"),
  p("Use two windows. In the first:"),
  terminal("npm run dev:backend"),
  p("In the second:"),
  terminal("npm run dev:frontend"),
  p("Open `http://localhost:5173`. To stop, press **Ctrl + C** in both windows."),
  h("Other useful commands"),
  table(["Command", "What it does"], [["`npm run db:seed -- --reset`", "Empties the local database and fills it again. **Never on the live one**"], ["`npm test -w backend`", "Server checks"], ["`npm run e2e -w frontend`", "Browser checks"], ["`npm run i18n:check -w frontend`", "Looks for missing translations"], ["`npm run db:restore -w backend -- file`", "Checks a backup; with `--to` it fills an empty database"], ["`npm run db:docs`", "Writes `docs/DATABASE.md` again"], ["`npm run db:new -w backend -- name`", "Makes an empty migration"]], "dense"),
  h("If it does not work"),
  table(["Message", "Reason and answer"], [["npm.ps1 cannot be loaded", "PowerShell blocks scripts. Type `npm.cmd` in place of `npm`"], ["ECONNREFUSED 27017", "MongoDB is not running. Start the MongoDB service"], ["Port 5000 (or 5173) is in use", "An old window is still running. Close it"], ["Pending migrations", "Run `npm run db:migrate`"], ["The page opens, but no data", "Is the backend window running? Look for a red message there"]], "dense"),
  tamil(["Node.js 22, Git, MongoDB நிறுவவும்; பிறகு npm install.", ".env.example-ஐ .env என்று நகலெடுத்து மதிப்புகளை நிரப்பவும்.", "db:migrate, db:seed ஓட்டி, backend மற்றும் frontend இரண்டையும் தொடங்கவும்.", "http://localhost:5173 திறக்கவும்."]),
]);

/* ---------------------------------------------------------------- 17 */
chapter("challenges", "Challenges and solutions", "Real problems from our history", "timeline", "rose", [
  lead("Examiners like this question. Every story here is in our Git history or in a comment in the code. Pick two or three and learn them well."),
  h("1. Screens with made-up data"),
  beside(shot("admin-home", { zoom: PAGE }), [p("**Problem:** The first version showed some fixed numbers written in the frontend."), p("**Solution:** We moved every screen to the database, with migrations and a seed script. The rule is now written in `CLAUDE.md`: no feature may use made-up data.")]),
  h("2. Two people book the same time"),
  p("**Problem:** Checking \"is it free?\" and then saving is not safe. Two requests can both see \"free\"."),
  p("**Solution:** A unique index on `slotKey`. The database itself refuses the second one, and we turn that error into a friendly message with 409."),
  h("3. The same reminder twice"),
  p("**Problem:** The job runs every minute, and there may be more than one server."),
  p("**Solution:** A unique `dedupeKey` for each reminder, and one-step claiming with a 5-minute lock."),
  h("4. The free server falls asleep"),
  p("**Problem:** After 15 quiet minutes there is no server, so no reminders."),
  p("**Solution:** Late work is not lost, because everything waits in the database. A GitHub timer calls `/jobs/tick` to wake the server. It is only a partial answer: the timer often starts late."),
  h("5. The first start on the live server"),
  p("**Problem:** The first seed was refused, because the program thought the database was not empty. The migrations had just made the clinic's row."),
  p("**Solution:** The seed script now accepts a database that has only what the migrations made. Commit: \"Let the first seed run right after the migrations\"."),
  h("6. The Android app closed when it opened"),
  p("**Problem:** Version 1.0.0 crashed at once. We saw it only on the emulator."),
  p("**Solution:** We printed the phone's log in the automatic check. The app read its web address in a wrong way. We fixed it in 1.0.1, hid 1.0.0, and added the emulator check, so it cannot happen again unseen."),
  h("7. Changing one field emptied the others"),
  p("**Problem:** Marking a follow-up as done removed its notes. Zod fills missing fields with default values, and those empty values were saved."),
  p("**Solution:** A helper, `parse-changes`, keeps only the fields that were really sent. A server check now protects it."),
  h("8. Sign-up without a code"),
  p("**Problem:** When the email company was not ready, sign-up showed \"Internal server error\"."),
  p("**Solution:** A clear message for the patient, and the detail only in the server log."),
  h("9. Slow first page"),
  p("**Problem:** The map and unused screens were loaded at once, and the phone score was low."),
  p("**Solution:** The map loads after a tap, every page is a separate small file, and Tamil texts load only when chosen. The score is now 95 to 98."),
  h("10. A page stayed empty after the internet returned"),
  p("**Problem:** A page opened offline showed an error, even when the internet was back."),
  p("**Solution:** The page listens for the browser's `online` event and loads again by itself."),
  h("11. The button that moved"),
  p("**Problem:** While we recorded the registration film, a line of text appeared above the save button and pushed it away. The click missed."),
  p("**Solution:** The line now appears below the buttons. Making a guide found a real mistake."),
  remember("Tell each story in three steps: **what went wrong, how we found the cause, what we changed**."),
  tamil(["ஒரே நேரம் இருமுறை பதிவாவதைத் தடுக்க தரவுத்தளத்தில் தனித்துவக் குறியீடு வைத்தோம்.", "Android செயலி 1.0.0 திறந்தவுடன் மூடியது; பதிவைப் பார்த்து 1.0.1-ல் சரிசெய்தோம்.", "இலவச சேவையகம் உறங்கும்; வேலைகள் தரவுத்தளத்தில் காத்திருப்பதால் தொலையாது."]),
]);

/* ---------------------------------------------------------------- 18 */
chapter("future", "Limits and next steps", "What is not finished, said honestly", "future", "amber", [
  lead("If an examiner finds one of these, say: \"Yes, we know. This is how we would solve it.\""),
  table(["Limit today", "Next step"], [
    ["**SMS and WhatsApp are not connected.** The code is ready, no company account", "Get an account and a DLT registration, allow only approved numbers first, then set the keys"],
    ["**The free server sleeps**, so reminders can be late", "A paid plan, or a separate worker (`worker.js` exists)"],
    ["**Offline** covers opening, registration and desk booking only", "Keep today's patients on the device, encrypted"],
    ["A repeated offline send could make a second copy, because the server ignores `x-idempotency-key`", "Store the key with a unique index"],
    ["**\"AI review\" uses fixed rules.** There is no AI model behind it. It is in English, like the headings on PDFs", "A real model, with a person always checking; Tamil"],
    ["**One clinic in practice.** The database has organizations and facilities, but we tried only one centre. Some staff can do more by the API than their menu shows", "Check every query with two or more centres, and make the API as strict as the menu for each role"],
    ["Not linked to **ABHA** or the national health system", "Join the ABDM sandbox"],
    ["UPI opens the payment app, but the bank does not confirm", "A payment gateway"],
    ["Backups are made by hand, and restoring needs a command", "A backup every night, and daily Atlas backups"],
    ["No Play Store, no iPhone app file, no own domain name", "When the clinic wants it"],
    ["Not tried in a real health centre; no voice help for people who cannot read", "A small trial with staff; read-aloud in Tamil"],
    ["No TypeScript and no lint tool; `morgan` is installed but not used, `idb` is used but not listed", "Add both, clean up `package.json`"],
  ], "dense"),
  h("What we would build next"),
  chain([["chat", "SMS", "For basic phones", "rose"], ["cloud", "Offline records", "For VHN visits", "blue"], ["shield", "Backup", "Every night", "violet"], ["server", "Many centres", "One system", "teal"], ["heart", "ABHA", "National ID", "amber"]]),
  key("Never say that SMS works on the live site. Say: \"The SMS part is written and checked with a stand-in, but no SMS company is connected.\""),
  tamil(["SMS, WhatsApp, ABHA இணைப்பு இன்னும் இல்லை.", "இலவச சேவையகம் உறங்குவதால் நினைவூட்டல் தாமதமாகலாம்.", "அடுத்து: SMS, முழு ஆஃப்லைன் பதிவுகள், பல மையங்கள், குறியாக்கம் செய்த காப்புப்பிரதி."]),
]);

/* ---------------------------------------------------------------- 19 */
const all = draw.commits();
chapter("timeline", "Project timeline", "From the first commit to the live site", "timeline", "blue", [
  lead(`This plan is drawn from the Git history: ${all.length} commits without merges, from 27 August to 30 December 2026.`),
  figure(draw.gantt(), "Gantt chart from the commit history."),
  honest("Git shows when work was **saved**, not when it was done. Between the dots in the upper part there are weeks without commits; most of the saved work is from 29 and 30 December. Most commits are from one account. If you are asked, say who worked on what."),
  h("Milestones"),
  table(["Date", "What happened"], [["27 August", "First version: patients, queue, visits, pharmacy, laboratory"], ["1 November", "Final code of the first release, first hosting fixes, first administrator command"], ["5 December", "Patient app: care plans, reminders, family accounts, Tamil, health tracking"], ["29 and 30 December", "Every screen on the database, migrations, Message Center, billing, check-in"], ["30 December, midday", "Live on Render, Atlas and Brevo"], ["30 December, afternoon", "User guide and films, 12 doctors, installable app, Android 1.0.1"], ["30 December, evening", "Final check of all pages, roles and devices; version 2.1.1"]]),
  h("Every commit"),
  `<ol class="history" data-split>${all.map(({ at, text }) => `<li><b>${Number(at.slice(8, 10))} ${{ "08": "Aug", 11: "Nov", 12: "Dec" }[at.slice(5, 7)]}, ${at.slice(11)}</b> ${text.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</li>`).join("")}</ol>`,
  tamil(["ஆகஸ்ட் 27 அன்று தொடக்கம்; டிசம்பர் 30 அன்று நேரலை.", "டிசம்பர் 5: நோயாளி செயலி, நினைவூட்டல், குடும்பம், தமிழ்.", "Git வேலை சேமிக்கப்பட்ட நேரத்தைக் காட்டுகிறது, செய்த நேரத்தை அல்ல."]),
]);

/* ---------------------------------------------------------------- 20 */
const words = { "ABHA": "The national health ID of India. RHMS is not linked to it", "API": "The list of things one program may ask another program", "APK": "The file that installs an Android app", "Atomic": "Done in one step that cannot be cut in half", "Audit log": "A diary of who did what", "Authentication": "Checking who you are", "Authorization": "Checking what you may do", "Backend": "The part that runs on the server", "bcrypt": "A slow, safe way to hash passwords", "Bearer token": "A token sent in the request header; who holds it, is let in", "Cache": "A copy kept near, to be faster", "CI/CD": "Automatic checks and automatic publishing", "Collection": "A table in MongoDB", "Component": "A reusable piece of a React screen", "Controller": "Reads the request and sends the answer", "CORS": "The rule which websites may call our API", "cron": "A way to write \"run this at these times\"", "CRUD": "Create, read, update, delete", "CSP": "Content-Security-Policy: which scripts and pictures a page may load", "CSRF": "An attack that uses your cookie from another site", "Dedupe key": "A unique text that stops doubles", "Deployment": "Putting the program on the internet", "DLT": "The Indian register where SMS senders and texts must be approved", "Document": "One record in MongoDB", "Endpoint": "One address of the API", "Environment variable": "A setting outside the code", "Foreign key, reference": "A field that points to another record", "Framework": "A ready base to build on, such as Express", "Frontend": "The part you see in the browser", "Git": "Keeps every version of the code", "GitHub Actions": "Runs our checks on every push", "GridFS": "MongoDB's way to store files", "Hash": "A fingerprint of a text; you cannot go back", "HMAC": "A hash made with a secret key", "HTTPS": "Encrypted connection to a website", "i18n": "Internationalization: many languages (18 letters between i and n)", "Idempotent": "Doing it twice has the same result as once", "Index": "A sorted list that makes searching fast", "IndexedDB": "A small database inside the browser", "JSON": "A simple text form for data", "JWT": "JSON Web Token: a signed text that says who you are", "Lazy loading": "Loading a part only when it is needed", "Lighthouse": "Google's tool that marks websites", "MERN": "MongoDB, Express, React, Node.js", "Middleware": "A step that every request passes through", "Migration": "A small program that changes the database shape", "Monorepo": "Many parts in one repository", "NoSQL": "Databases without SQL tables", "ODM, ORM": "Turns database records into objects in code. Mongoose is an ODM (for documents); an ORM is for SQL", "Optimistic lock": "A version number that notices if someone else changed the record", "OTP": "One-time password: a code used once", "Paise": "1 rupee is 100 paise; we count money in paise", "PHC": "Primary Health Centre", "Polling": "Asking again and again", "Provider": "An outside company that sends messages", "Pull request": "Asking to add a change to the main code", "Push notification": "A message on the phone, even when the app is closed", "PWA": "A website that installs like an app", "Queue": "A waiting line; for patients, and for messages", "Rate limit": "How many tries are allowed in a time", "React hook": "A function such as `useState` that gives a component memory", "Repository": "The project folder in Git; in the backend also a file with database queries", "Responsive": "Fits every screen size", "REST": "A style of API with addresses and methods", "Role": "The job of a user, such as doctor", "Schema": "The description of the fields of a record", "Seed": "Filling an empty database with starting data", "Service worker": "A small program in the browser that works offline", "Session": "One signed-in device", "Slot": "One free time of a doctor", "Soft delete": "Hiding a record instead of erasing it", "SPA": "Single-page application: the page changes without a full reload", "Transaction": "Several changes, all or none", "TTL index": "MongoDB deletes old rows by itself", "TWA": "Trusted Web Activity: an Android app that shows our website", "UPI": "The Indian way to pay by phone", "Validation": "Checking the input", "VAPID": "The keys for web push", "VHN": "Village Health Nurse", "Webhook": "Another company calls our server to report something", "WebSocket": "A line that stays open in both directions", "Workbox": "Google's library for service workers", "XSS": "An attack that puts a script into a page" };
chapter("glossary", "Glossary", `${Object.keys(words).length} technical words in simple English`, "book", "teal", [
  lead("If a word in this guide is new to you, look here."),
  `<dl class="words" data-split>${Object.entries(words).map(([word, text]) => `<div><dt>${word}</dt><dd>${text.replace(/`([^`]+)`/g, "<code>$1</code>")}</dd></div>`).join("")}</dl>`,
  tamil(["ஒவ்வொரு தொழில்நுட்பச் சொல்லுக்கும் எளிய விளக்கம் இங்கே உள்ளது.", "முக்கியமானவை: API, JWT, PWA, migration, index, transaction, queue."]),
]);

/* ---------------------------------------------------------------- 21, 22 */
chapter("questions", "Questions and answers", `${total} questions, and 30 rapid-fire`, "book", "rose", [
  lead(`${total} questions in ${groups.length} groups. **Easy**: everyone must know it. **Medium**: a normal review question. **Hard**: for a strict examiner. Say the answer in your own words; do not learn it by heart.`),
  ...groups.flatMap((_, index) => questionBlocks(index)),
  h("Rapid-fire: 30 questions, one line each"),
  ...rapidBlocks(),
  tamil(["பதிலை மனப்பாடம் செய்யாமல், புரிந்து உங்கள் சொந்த வார்த்தையில் சொல்லுங்கள்.", "தெரியாவிட்டால் ஊகிக்க வேண்டாம்: \"அது இந்தத் திட்டத்தில் இல்லை\" என்று நேர்மையாகச் சொல்லுங்கள்."]),
]);

chapter("revision", "Quick revision sheet", "Two pages, just before the review", "care", "teal", [
  `<div class="two-cols"><div>${[
    h("In one breath"), p("RHMS is a website and app for a village health centre. It keeps every visit, reminds patients in Tamil or English, and connects the desk, doctor, pharmacy, lab and family."),
    h("Numbers"), table(["What", "How many"], [["Roles", "8"], ["API addresses", "288"], ["Collections, indexes", "64, about 280"], ["Migrations", "14"], ["Kinds of reminder", "11"], ["Server checks", "40"], ["Browser checks", "286 passed"], ["Lighthouse", "95–98 phone, 100 computer"], ["Languages", "2"]], "dense"),
    h("Stack"), table(["Part", "Technology"], [["Screen", "React 19, Vite 7, Tailwind 3"], ["Server", "Node.js 22, Express 5, Zod 4"], ["Database", "MongoDB, Mongoose 9"], ["Live", "Socket.IO"], ["Sign-in", "JWT, bcrypt, codes"], ["App", "PWA (Workbox), TWA (APK)"], ["Hosting", "Render, Atlas, Brevo, GitHub"]], "dense"),
  ].join("")}</div><div>${[
    h("Times to remember"), table(["What", "Value"], [["Reminder job", "every 60 seconds"], ["Message worker", "every 10 seconds"], ["Tries", "3 (after 1 and 5 minutes)"], ["Quiet hours", "9 PM to 7 AM"], ["Access token", "1 hour"], ["Refresh token", "7 days staff, 30 days patients"], ["One-time code", "6 digits, 10 minutes, 5 tries"], ["Upload", "10 MB; PDF, JPG, PNG"], ["Visit reminders", "6 PM before, 7 AM on the day"], ["Doses", "8 AM, 1 PM, 8 PM"], ["Missed-visit check", "8 PM"]], "dense"),
    h("Files to open if asked"), table(["Topic", "File"], [["Roles", "`middlewares/auth.js`"], ["Sign-in", "`auth.service.js`"], ["Reminders", "`reminder.service.js`"], ["Messages", "`message-queue.service.js`"], ["Booking", "`appointment.service.js`"], ["Offline", "`ConnectivityContext.jsx`"], ["Numbers", "`id-generator.js`"]], "dense"),
  ].join("")}</div></div>`,
  h("The whole system in one line"),
  chain([["phone", "Screen", "React", "rose"], ["lock", "Middleware", "Token, role", "blue"], ["check", "Zod", "Input", "blue"], ["gear", "Service", "Rules", "teal"], ["database", "MongoDB", "64 collections", "violet"], ["clock", "Job", "Each minute", "amber"], ["mail", "Queue", "Email, push", "teal"]]),
  flow("system-flow", "From a visit to a message"),
  `<div class="two-cols"><div>${[
    h("Four ideas that show quality"), list(["**Unique index** on `slotKey`: no double booking.", "**Dedupe key**: no double reminder.", "**Transaction**: a visit is saved completely or not at all.", "**Soft delete**: medical records are never erased."]),
    h("Why not…"), list(["**SQL?** Records differ and nest; the MERN stack is one language. SQL would also work.", "**A native app?** One code base, no store, easy updates.", "**Redis queue?** MongoDB is enough here, and free.", "**Microservices?** Too much for one centre."]),
  ].join("")}</div><div>${[
    h("Say it honestly"), list(["SMS and WhatsApp are **not connected**.", "The free server **sleeps**; reminders may be late.", "\"AI review\" is **rule-based**.", "The health ID is **not ABHA**.", "Offline: opening, registration, desk booking.", "All people in it are **invented**."]),
    h("Before you start"), list(["Open the live site 5 minutes early.", "Keep the PDF and the films on the laptop.", "Sign in to two windows: desk and patient.", "Decide who speaks about which part."]),
  ].join("")}</div></div>`,
  tamil(["RHMS: கிராம சுகாதார மையத்துக்கான பதிவு, நினைவூட்டல் செயலி. MERN, 64 தொகுப்புகள், 288 முகவரிகள், 8 பங்குகள்.", "SMS இணைக்கப்படவில்லை என்பதை நேர்மையாகச் சொல்லுங்கள்."]),
]);
chapters.at(-1).cls = "cheat";
