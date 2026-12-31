/*
 * The questions, one per line: level | question | answer.
 * E easy, M medium, H hard. Every answer describes what is really in the code.
 */
import { t, table } from "./kit.mjs";

const LEVEL = { E: "Easy", M: "Medium", H: "Hard" };
const text = {
  "The project|What, why, who and how it is different": `
E|What is your project?|RHMS is a web app for a village Primary Health Centre. It keeps the patient's visits, prescriptions, lab results and bills in one place, and sends reminders in Tamil or English.
E|What does the full name mean?|Rural Primary Health and Visit History Management System. "Visit history" is the main idea: every visit is kept and easy to find.
E|Who uses it?|Eight kinds of users: administrator, doctor, nurse, village health nurse, receptionist, pharmacist, lab technician and patient.
E|What are the main features?|Registration with a health ID, appointments and queue, consultation, pharmacy, laboratory, vaccination, billing, reminders, family accounts, health tracking, reports, Tamil and English, and an installable app.
E|Is it a website or an app?|Both. It is one website that can be installed like an app on a phone or computer. There is also an Android APK that opens the same site.
E|Is it live on the internet?|Yes, at rhms-village-clinic.onrender.com. It runs on free plans, so the first page can take up to a minute.
M|How is it different from existing hospital software?|Big hospital systems are made for large hospitals and trained staff. RHMS is small, simple and in Tamil. It also has a patient side: dose reminders, missed-visit messages and family accounts.
M|How is it different from the government's systems?|We do not replace them, and we are not connected to ABHA or the national network. RHMS shows how one centre can run its daily work and follow up patients.
M|What is the scope of the project?|The daily work of one health centre, from registration to follow-up. Not included: insurance claims, admission of patients to beds, video consultation and payment by a bank gateway.
E|Which data does the app show?|Invented people. We never used real patient data. The seed script makes the starting data.`,
  "Problem, objectives, novelty|Why RHMS is needed": `
E|What problem do you solve?|In many rural centres the history is in paper registers. It is slow to find, easy to lose, and nobody notices when a patient does not come back.
E|What are your objectives?|One digital record for each patient, faster work at the desk, automatic reminders, a missed-visit alert, and use in Tamil on any device.
M|What is new in your project?|The combination. A visit becomes medicine doses, a next visit and reminders by itself. If the patient misses the visit, both the patient and the doctor are told. A family member can look after an elder's record.
M|Why are missed follow-ups a problem?|Diseases such as high blood pressure and diabetes need regular checks. If nobody notices a missed visit, the illness can get worse. RHMS checks at 8 PM every day who did not come.
M|How do you know the problem is real?|We chose it from the general situation of rural centres. We did not do our own survey, and we say so. A trial in a real centre is the next step.
E|Who benefits most?|Patients with long-term illness, elders who need help from family, and staff who search registers today.
M|Can you prove that RHMS improves health?|No, not yet. We can prove that it works as designed: the checks pass. To prove better health we would need a trial and compare missed visits before and after.`,
  "Architecture and design|The big choices": `
E|What is the architecture?|Three layers: a React frontend, an Express backend and a MongoDB database. Background jobs run inside the backend and send reminders and messages.
E|What is MERN?|MongoDB, Express, React and Node.js. All four use JavaScript, so the team learns one language.
M|How does one request travel?|The React page calls the API with axios. The server checks the limit, the token and the role, Zod checks the input, a service applies the rules, Mongoose reads or writes, and a JSON answer goes back.
M|Why did you split routes, controllers, services and models?|Each has one job. Routes name the address and role, controllers read the request, services hold the rules, models describe the data. So a rule is changed in one place.
M|Why MongoDB?|A visit has nested lists such as symptoms, readings and medicines, and they fit well in one document. JSON is the same shape in all layers, and Atlas has a free plan.
H|Would SQL be better for health data?|SQL is also a good choice, because patients, visits and bills are related. We get the safety we need in MongoDB with schemas, unique indexes, references and transactions. If heavy cross-reports were the main job, we would choose PostgreSQL.
M|Why a PWA and not a native app?|One code base for all devices, no store account, and updates arrive at once. A native app would need separate code for Android and iPhone.
H|What do you lose with a PWA?|Less access to the phone's hardware, weaker background work, and on iPhone notifications work only after installing. For our screens this is enough.
M|Is it a monolith or microservices?|A modular monolith: one backend program with clear modules. For one centre it is simpler and cheaper. The jobs can already run as a separate process with worker.js.
H|Where do the background jobs run?|Inside the API process, with timers in jobs.service.js. The setting RUN_JOBS_IN can move them to worker.js. The work itself waits in MongoDB, so a restart loses nothing.
H|Why no Redis or RabbitMQ for the queue?|They would be one more server to pay for and to learn. A MongoDB collection with one-step claiming gives us a safe queue at this size. With very many messages we would move to a real queue.
M|Why REST and not GraphQL?|REST is simple, easy to test and easy to protect by role for each address. Our screens do not need free-form queries.
M|Where do you use WebSockets?|With Socket.IO for the queue, the waiting-room screen, the bell and dashboards. The server tells the screens at once that something changed.`,
  "Technologies and libraries|Every tool we use": `
E|Which languages did you use?|JavaScript for frontend and backend, HTML and CSS for the pages, JSON and YAML for settings, and a small Android project built with Gradle.
E|What is React?|A library to build screens from components. When the data changes, React changes only that part of the page.
E|What is Node.js?|A program that runs JavaScript on a server. It is good at many small waiting tasks, such as database calls.
E|What is Express?|A small web framework for Node.js. It connects addresses to functions and runs middleware before them.
M|What does Mongoose do?|It gives MongoDB collections a schema with types, required fields, default values and links. It is an ODM: it turns documents into JavaScript objects.
M|What is Zod, and why use it if Mongoose has a schema?|Zod checks the input before it reaches our rules, and gives a clear message for each field. Mongoose protects the last step, the saving. Two layers are safer.
M|Why Vite?|It starts fast in development, and for the live site it makes small files, one for each page.
M|Why Tailwind CSS?|Styles are short classes in the component. Unused styles are left out, and the design stays the same on all pages.
E|What does axios do?|It calls the API. In one place we add the token to each request and renew it when it is too old.
M|What does i18next do?|It shows texts by key in the chosen language. If a Tamil text were missing, it would show English.
M|What is Workbox?|Google's library for service workers. The plugin vite-plugin-pwa uses it to keep the app's files on the device.
M|What is pdfkit used for?|To draw PDFs on the server: prescriptions, bills, reports and referral letters. It uses a Tamil font for names.
M|Why Luxon?|Reminders depend on the clinic's time. Luxon handles the time zone Asia/Kolkata, even when the server is in another country.
E|What are bcryptjs and jsonwebtoken for?|bcryptjs hashes passwords. jsonwebtoken makes and checks the signed sign-in tokens.
M|What do helmet and cors do?|helmet adds security headers. cors allows only our own website to call the API from a browser.
M|What are jsQR and qrcode?|qrcode draws the patient's card. jsQR reads it with the camera when the browser cannot do it alone.
M|What do multer and GridFS do?|multer receives an uploaded report. GridFS stores the file inside MongoDB in pieces, because the free server's disk is wiped at each restart.
M|Did you use any AI model in the app?|No. The page "AI review" makes drafts with fixed rules, and staff must accept them. A real model could be connected there later.
H|Are there unused packages?|Yes, morgan is installed but we use pino. And idb is used but not listed by us, because it comes in with Workbox. Both are small clean-up tasks.`,
  "Sign-in and roles|Module 1": `
E|How does a user sign in?|With an email, phone number or patient ID and a password. Patients can also use a one-time code.
M|How does login work in the code?|auth.service.js finds the user, compares the password with bcrypt, then makes an access token and a refresh token and stores the session in the user's record.
M|Why two tokens?|The access token is short, 1 hour, and goes with every request. The refresh token lives longer and only gets a new access token. A stolen access token soon stops working.
E|What is inside the token?|The user's ID, name, email, role and session, and the end time. No password and no medical data. It is signed, so a change is noticed.
M|Show where the role is checked.|In backend/src/middlewares/auth.js, requireRoles. Every route file puts it before the controller. In the frontend, navigation.js hides the menu items, but the server's check is the real one.
M|What happens if a pharmacist types the address of the staff page?|The page guard sends them away. If they call the API directly, requireRoles answers 403, Access denied. We tried 387 such page visits; none got in.
H|JWTs cannot be cancelled. How do you sign out a device?|We keep a list of active sessions in the user's record. requireAuth looks there on every request. If the session is gone, the token is refused, even when its signature is right.
H|Is a database read for every request not slow?|It is one read by the main key, about the fastest there is. We accept it, because switching off an account must work at once.
M|How is the one-time code kept safe?|Only a keyed hash is stored. It ends after 10 minutes, after 5 wrong tries, or after one use. A new code cancels the old one.
M|What if someone tries many passwords?|After 8 tries in 15 minutes for one account from one address, the server answers 429 and asks to wait. bcrypt also makes each try slow.
M|Why the same message for a wrong name and a wrong password?|So nobody can find out who has an account.`,
  "Patients and health ID|Module 2": `
E|How is a patient registered?|The receptionist fills in name, phone, age and village. The app looks for a similar person, then saves. The patient gets a health ID and a QR card.
E|What does the health ID look like?|RPHC-PAT-2026-000184: the centre, the kind of record, the year and a number.
H|How do you make sure two patients never get the same ID?|A row in counters is increased in one atomic step with $inc. Two requests at the same moment get two different numbers. A unique index is the second lock.
M|Why not simply count the patients and add 1?|Two people could count at the same time and get the same number. And after removing one, the count would repeat an old number.
M|What is in the QR code?|A random value, no name and no illness. Only the clinic's app can turn it into a patient.
M|How do you avoid the same person twice?|Before saving, the app asks /patients/duplicate-check with name and phone and shows similar people. The receptionist decides.
M|Can a patient record be deleted?|Not really. An administrator archives it with a reason. It disappears from lists and the person cannot sign in, but it can be restored.
M|Is your ID the ABHA number?|No. ABHA is the national health ID. Ours works only inside RHMS. A link to ABHA is a future step.`,
  "Visits and consultation|Module 3": `
E|What does the doctor see?|The queue of today, and for the called patient the allergies, long-term illnesses, last visits and home readings.
M|What happens when the doctor presses Complete?|The visit, the prescription, lab requests and the next visit are saved together. The pharmacy and lab are told, the bill can be made, and reminders start.
H|What if the server stops in the middle of that?|On Atlas we use a transaction, so nothing is half saved. On a laptop with a simple MongoDB there are no transactions, and the log says so.
M|Where is the visit history shown?|In the patient's file as a timeline in date order: visits, prescriptions, lab results, vaccines and uploads. The patient sees the same in the app.
M|Can a doctor change an old visit?|The app has no button to rewrite a finished visit. New facts are written in a new visit, so the history stays true.
E|Which readings are stored?|Blood pressure, pulse, temperature, oxygen, weight, height and blood sugar.`,
  "Prescriptions, pharmacy, lab, vaccines|Modules 4": `
M|How does the prescription reach the pharmacist?|It is a row in prescriptions with the status pending_pharmacy. The pharmacist's page lists these, and Socket.IO updates it at once.
M|What happens when medicines are given?|The stock of the chosen batch goes down, a stockmovements row says why, and the prescription becomes partially or fully dispensed.
M|How do you handle expired medicines?|Every batch has an expiry date. Batches are listed with the earliest date first, an expired one cannot be received, and there is an alert 30 days before.
M|What if a medicine is out of stock?|The pharmacist can ask for another one. The doctor sees the request and says yes or no.
E|How does the lab part work?|The doctor asks for a lab test, the technician takes the sample and enters the result, someone verifies it, and the doctor reviews it.
M|Does the system find dangerous combinations of medicines?|No. We only show the recorded allergies. Checking interactions needs a trusted medicine database.
E|What does the vaccination part do?|It has the schedule by age, the stock, who got which dose, what is due, and side effects.`,
  "Appointments and queue|Module 5": `
E|How does a patient book?|Choose department, doctor, date and a free time, then confirm. A message arrives at once.
M|How are free times worked out?|From the doctor's working days, hours, breaks and slot length, minus the times already booked. The code is in doctor-schedule.service.js.
H|What if two people book the same slot at the same moment?|Both may see it as free, but the database has a unique index on slotKey: doctor, date and time. The first is saved. The second gets error 11000, which we turn into "that time was just booked" with status 409.
H|Why is checking first not enough?|Between the check and the save another request can come in. That is a race condition. Only the database can decide safely.
M|What happens when an appointment is moved?|A new appointment is made and linked to the old one, the old time is free again, and the old reminder is not sent.
E|How does the queue work?|At check-in the patient gets a token. The doctor calls the next one. Emergencies and other urgent patients come first.
M|What does the waiting-room screen show?|Token numbers, doctor and room, but no names. It needs no sign-in, because it has no private data.
M|What about a patient who comes without a booking?|The receptionist gives a walk-in token. They wait in the same queue.`,
  "Reminders and scheduler|Module 6, the heart of RHMS": `
E|Which reminders do you send?|Eleven kinds: visit tomorrow, visit today, medicine dose, refill, medicine expiry, missed visit to patient and to doctor, health check, birthday, yearly check-up and feedback.
E|When is a visit reminder sent?|At 6 PM the day before and at 7 AM on the day.
M|How is a reminder scheduled?|We do not set a timer for each one. Every 60 seconds a job asks the database what is due now, and writes it as a row in reminders. Then it sends the rows.
H|Why not one timer for each reminder?|Timers live in memory and are lost at a restart. Rows in the database stay. Moving a visit also needs no timer change, because we look at the current data.
H|How do you avoid sending twice?|Each reminder has a unique dedupeKey, for example dose and its ID. The database refuses a second row. For sending, one server claims the row and locks it for 5 minutes.
M|What if the visit is cancelled after the reminder was made?|Just before sending, staleReason checks again. The reminder gets the status skipped, with the reason.
M|What happens if the server was off for some hours?|When it starts, it finds what is due. A visit reminder is still sent if it makes sense. A dose reminder more than 2 hours late is left out, because it could cause a double dose.
M|How does the system know that a visit was missed?|After 8 PM it looks for a visit record of that day. If there is none, the visit is marked missed, and the patient and the doctor are told.
M|What does a patient do with a dose reminder?|Taps "I took it". The dose is marked as taken, and the doctor sees how regularly the medicine is taken.
E|Can a patient turn reminders off?|Yes, each kind and each channel, under Reminder settings, or with the link in the email.
H|Two servers run the job at the same moment. What happens?|Both try to write the same reminder, and one is refused by the unique key. Both try to claim the row, and findOneAndUpdate gives it to only one.
H|Why setInterval and not a cron library?|All our jobs are "every so many seconds", so a cron library adds nothing. The question "is it 6 PM yet?" is answered from the data with Luxon.`,
  "Messages: email, SMS, WhatsApp|Module 7": `
E|Which messages really go out today?|Email through Brevo, notifications in the app, and web push on devices that allowed it. SMS and WhatsApp are not connected.
E|Why is SMS not working?|No SMS company is connected. In India the sender and every text must be registered (DLT), and each SMS costs money. The code is ready.
M|What happens if the SMS fails?|The queue tries three times: at once, after 1 minute and after 5 minutes. Then the status is failed, and staff see it in the Message Center. The bell in the app still shows the message.
M|What happens if an email fails?|Also three tries. After that the same message is queued as an SMS, if there is a phone number. Today that SMS stays not_sent, because no SMS company is connected.
M|How can you change the company without changing the code?|Each company is a small function with the same input and output. The setting EMAIL_PROVIDER or SMS_PROVIDER chooses one.
M|What are quiet hours?|From 9 PM to 7 AM no email, SMS or WhatsApp goes out. They wait until 7 AM. Only one-time codes go at once.
M|How do you know that an email arrived?|Brevo calls our webhook and reports delivered or bounced. The address contains a secret, so others cannot send false reports.
E|Where do the texts come from?|From notificationtemplates in the database, one for each language and channel. The administrator can edit them.
M|What is a do-not-contact list?|Numbers and addresses that must never get a message. The worker looks there before it sends.
H|How do you stop a crash from sending twice?|The row is marked "sending" with a 5-minute lock before we call the company. In one rare case a double is possible: the company accepted the email and the server stopped before saving "sent". We chose a rare double over a lost message.`,
  "Family, health tracking, feedback|Modules for patients": `
E|What is a family account?|One person can look after the records of children or parents: book for them, see medicines and get their reminders.
M|How is privacy kept there?|A link works only after the other person accepts, or after the clinic approves it. Either side can end it.
H|Where does the server check family access?|In patient-context.js. It reads which patient is meant and looks for an active family link. Without one the answer is 403.
E|What can a patient track?|Blood pressure, blood sugar, weight, temperature and pulse, with charts for a week, a month and three months.
M|Who decides if a value is high?|Fixed ranges in constants/health.js. For example, 140/90 and above is high, 180/120 and above is urgent. It is a hint to call the clinic, not a diagnosis.
E|What is visit feedback?|Three hours after a visit the patient is asked for one to five stars and a comment. It is accepted once for each visit.`,
  "Billing and PDFs|Module 9": `
E|What does billing do?|It makes a bill from a price list, records payments by cash, UPI, card or insurance, and prints a receipt.
M|Why do you store money in paise?|Computers cannot store some decimals exactly: 0.1 + 0.2 is not exactly 0.3. Whole paise are always exact.
H|Two clerks record the same payment at once. What happens?|The update checks the old paid amount in the same step. Only one can match, so the payment counts once. There is a server check for this.
M|Does the UPI payment confirm by itself?|No. The link opens the UPI app with the amount. The clerk looks if the money came, and then records it.
M|Where are PDFs made?|On the server with pdfkit, when someone asks. They are not stored; the data is.`,
  "Offline and languages|Modules 10 and 11": `
E|Does it work without internet?|Partly. The app opens, and the desk can register a patient or book. These wait on the device and are sent later. Reading old records needs the internet.
M|How does the app open offline?|A service worker keeps the app's files on the device. The page comes from there and not from the internet.
M|Where are waiting changes kept?|In IndexedDB, the database inside the browser. The store is called pendingMutations.
H|What if the time was taken while the desk was offline?|The server answers 409 when the change is sent. The app marks it as a conflict, and the receptionist chooses another time.
H|Can an offline registration be saved twice?|In a rare case, yes: the server saved it, but the answer got lost. The app already sends an x-idempotency-key, but the server does not use it yet. A unique index on that key would solve it.
E|How do you change the language?|With the language button at the top, or in Settings. All texts change without reloading, and messages follow the same choice.
M|How do you keep the two languages complete?|A script compares en.json and ta.json and fails if one key is missing. It runs on every change.
H|Does Tamil make the app slower?|No. The Tamil texts load only when Tamil is chosen. The Tamil font is loaded only for Tamil letters.
M|How are names shown in Tamil?|The database keeps the name in English letters and in Tamil, if known. Otherwise the server writes the sounds in Tamil letters.`,
  "Install, PWA, APK|Module 12": `
E|How do you install it on a phone?|Android: open the site and tap Install, or download the APK. iPhone: in Safari tap Share, then Add to Home Screen.
M|What is needed for a PWA?|HTTPS, a manifest with name and icons, and a service worker.
M|What is inside your APK?|A small shell, only about half a megabyte, that opens our website full screen. It is a TWA. The program itself is the website.
M|How do users get updates?|The website part updates by itself. For a new APK the administrator adds the version, and older apps show "Update available".
H|Why is there no address bar in the APK?|The site has a file, assetlinks.json, with the fingerprint of our signing key. Android compares it with the app, and trusts the pair.
M|Why is it not in the Play Store?|It costs money and needs a review. For a review project a direct download is enough. Android shows a warning about unknown sources, which is normal.`,
  "Database|Collections, links, indexes, migrations": `
E|How many collections do you have?|64. The most important are patients, users, visits, prescriptions, appointments, reminders and message_logs.
E|What is a document?|One record in MongoDB, similar to a row, but it can hold lists and smaller objects.
M|How are records connected?|By reference: a visit has patientRef with the _id of the patient. Mongoose follows it with populate.
M|Which relations do you have?|One to many: a patient has many visits. One to one: a visit has at most one prescription. Many to many: users and patients through familylinks.
H|Does MongoDB check that a reference is valid?|No, there are no real foreign keys. Our services check that the record exists, and we never hard-delete medical records, so links do not break.
H|Is your database normalised?|Mostly yes for shared data, close to third normal form. Some values are copied on purpose, such as the doctor's name on a visit, so an old paper stays true and lists are quick.
M|What is an index, and what does it cost?|A sorted list that finds records quickly. It needs space and makes each write a little slower. So we index only what we search or what must be unique.
M|Give an example of a useful index.|visits by patientId and visitDate. The history of one patient opens at once, newest first.
M|What is a TTL index?|MongoDB deletes the row by itself after a time. We use it for one-time codes and rate limits.
E|What is a migration?|A small file that changes the database, with up and down. All computers and the live server run the same files in the same order.
M|Why not let Mongoose create the indexes?|It would happen silently when the server starts, and could be slow or fail on live data. With a migration we decide when, and can see it in Git.
M|What is the seed script for?|It fills an empty database with invented, realistic data for development and presentation. It must never be run with reset on a live database.
H|How do you delete a patient's data if they ask?|The app only hides it, because medical records must usually be kept. A real clinic needs a rule about how long, and a tool to erase after that. We do not have it yet.
H|How do you make a backup?|A button under Settings saves the whole database in one file. It is encrypted with AES-256-GCM, and the key is not in the file. The app opens the file again to prove it is complete. Restoring is a command, only into an empty database.`,
  "API|Addresses, methods, answers": `
E|What is an API?|A list of addresses where the frontend asks the backend for data. Ours has 288, all under /api/v1.
E|What is the difference between GET and POST?|GET only reads. POST creates something or starts an action.
M|What is the difference between PUT and PATCH?|PUT saves the whole thing again, PATCH changes only some fields. We use PATCH for a patient's details.
M|What is the difference between 401 and 403?|401: we do not know who you are, sign in. 403: we know you, but you are not allowed.
E|What does every answer look like?|success, message, and data. If it fails: success false, a message, and errors for each field.
M|Why v1 in the address?|If we change the API in a way that breaks old apps, we can add v2 and keep v1 for some time.
M|How do long lists work?|With page and limit. The answer also has the total and the number of pages.
M|How do you check the input?|With Zod files in validators. A wrong value gives 400 with the name of the field.
H|How would another hospital read your data?|We have an address that gives a record in the form of FHIR, the health data standard. It is a basic export, not checked by an outside body.`,
  "Security and privacy|Protecting patient data": `
E|How are passwords stored?|As a bcrypt hash with cost 12. Nobody can read the password, not even we.
M|What is a salt?|A random text added to each password before hashing. The same password then gives different hashes. bcrypt does it by itself.
M|Are you safe from SQL injection?|We use no SQL. The matching danger is NoSQL injection, where someone sends an object like $ne. Zod accepts only text there, and a server check tries this attack.
M|How do you stop XSS?|React shows user text as text, not as HTML. Emails are escaped. The Content-Security-Policy runs scripts only from our own site.
H|Why do you not need a CSRF token?|CSRF works when the browser sends a cookie by itself. We send the token in a header with our own code, and another website cannot do that.
H|Is localStorage safe for tokens?|A script on our page could read it, so XSS would be dangerous. We lower the risk with a strict CSP and short tokens. An HttpOnly cookie is safer against that, but then CSRF protection is needed.
E|Where are your secret keys?|In backend/.env on our computer and in Render's settings. Never in Git.
M|What do you do if a key gets out?|Make a new one at the company, change it in Render, and delete the old one. A new JWT secret signs everybody out.
M|How is data protected on the way?|With HTTPS. Render gives the certificate, and the connection to Atlas is encrypted too.
H|Which law applies to patient data in India?|The Digital Personal Data Protection Act, 2023. We follow its ideas: consent, few data, limited access. But we had no legal check, so we do not claim that we fulfil it.
M|Can the administrator see everything?|Almost everything in the clinic. That is why important actions are written to auditlogs.
H|Is the Aadhaar number stored?|Our form does not ask for it. There is an optional field in the database, and it is not encrypted. Before real use we would remove or encrypt it.`,
  "Testing and deployment|Checks, hosting, updates": `
E|How did you test it?|40 server checks, 286 browser checks on phone, tablet and computer sizes, an Android emulator, Lighthouse, and by hand.
M|What is the difference between unit, integration and end-to-end tests?|A unit test checks one function. An integration test checks parts together, like our server checks with a real database. An end-to-end test uses the browser like a person, like our Playwright checks.
M|Do your tests change real data?|No. They use their own database, which is made and removed for the run.
M|What are your Lighthouse scores?|On the live site: performance 95 to 98 on a phone and 100 on a computer. Accessibility, best practices and SEO are 100.
E|Where is it hosted?|Frontend and backend on Render, the database on MongoDB Atlas, email by Brevo.
M|What happens after you push to GitHub?|GitHub Actions runs the checks. When they pass on main, Render builds, runs the migrations and starts the new version.
M|What if the new version is broken?|The health check at /health/ready must answer, or Render keeps the old one. We can also press Rollback in Render.
M|What does the free plan cost you?|Money: nothing. But the server sleeps after 15 quiet minutes, so the first visit is slow and reminders can be late.
M|Why environment variables?|The same code runs on the laptop and on the server with different settings, and secrets stay out of the code.
H|What is not tested?|Many users at once, real iPhones, notifications inside the APK, and use by real clinic staff.`,
  "Rural use|Internet, elders, basic phones, Tamil": `
E|What if there is no internet in the village?|The desk can go on registering and booking. The data is sent later. For reading records the internet is still needed.
E|How can elderly people use it?|Large buttons, few steps, Tamil, sign-in with a code, and a family member can do it for them. The reception can also do everything at the desk.
M|What about people with a basic phone?|They can be registered and treated without a phone. For reminders they need SMS, which is not connected yet. This is our most important next step.
M|What about people who cannot read?|Today a family member or the health nurse helps. Read-aloud and phone calls in Tamil would be a good addition.
M|How does the village health nurse use it?|On a phone: households, outreach camps, follow-up jobs and vaccines that are due.
E|What if the patient forgets the card?|The desk finds the patient by name, phone number or health ID.
M|What if a family shares one phone number?|That is allowed. One person can sign in and look after the others as family members.
M|How much internet does it use?|Little after the first opening. The app's files stay on the device, and only the data is loaded.
M|What about power cuts?|The data is on the internet, not on the clinic's computer. A phone can go on working with mobile data.`,
  "Tricky questions|What strict examiners like to ask": `
H|How would you scale this to 1000 PHCs?|First add the clinic to every query and check it with many centres; the database already has organizations and facilities. Then paid hosting with several API servers, a separate worker, a Redis adapter for Socket.IO, a larger Atlas cluster split by clinic, and a real message queue.
H|What would break first with many users?|The free server. After that the reminder job, because it reads all active medicine courses in one round. We would split that by clinic and time.
H|What would you do differently?|Connect the database from the first day, write tests earlier, make small commits, use TypeScript, and ask a real health centre before building.
M|What was the hardest part?|Reminders that are never double and never wrong: unique keys, claiming, checking again before sending, and retries.
H|What if the database is down?|/health/ready fails, and people see an error message. Atlas keeps three copies and changes to another by itself. Messages wait in the database, so nothing is lost.
H|What if two staff change the same patient?|The last one to save wins for the fields they sent. Only the changed fields are saved, so different fields do not collide. For next visits and medicine plans there is also a version number.
M|Did you copy this from somewhere?|We used open-source libraries, and they are listed in package.json. The rules of the clinic are our own code. We can open any file and explain it.
M|Did you use AI tools to write it?|Answer honestly for your team: which tool, and for what. The Git history names Claude as co-author on commits. What matters is that you understand and can explain the code.
H|Why should a clinic trust software made by students?|It should not, without a trial. We offer a working base, checks, and an open list of limits. Before real use it needs a security audit, legal advice and training.
H|Is the project finished?|The planned main features work, except SMS and WhatsApp. Open points are in the chapter "Limits and next steps".
H|What if somebody books all the slots as a joke?|A patient must have an account, and can book at most 10 times in an hour. Staff can cancel bookings.
M|What if the server's clock is wrong?|All times use the clinic's time zone with Luxon. The hosting company keeps the clock right. A wrong clock would send reminders at the wrong time.
H|Why 64 collections? Is that not too many?|Each has one clear job: 9 for people, 10 for visits, 7 for the pharmacy, and so on. One giant collection would be slower and harder to protect by role.
M|What part did you do?|Each member should prepare this: name two modules, and for each one the screen, the main file and one problem you solved.
H|What does it cost to run in a real clinic?|Today nothing. A real clinic needs a paid server and database, and pays for every SMS. We have not worked out exact prices, because they change.`,
  "More questions on each module|So that everybody can answer for any part": `
E|What does the dashboard of the administrator show?|Patients today, people waiting, visits, money received, charts by day, and quick actions.
M|Where do the charts get their numbers?|From the database at that moment, with aggregation queries in analytics.service.js and clinic-insights.service.js.
E|Which reports can you download?|Patients, visits, appointments, medicines and others, as PDF, Excel or CSV.
M|What is a referral?|Sending a patient to a bigger hospital. RHMS writes the letter as a PDF and asks for the patient's consent.
E|What are announcements?|A message from the administrator to many patients, for example about a health camp, now or at a chosen time.
M|How does the bell get new messages without reloading?|The server sends an event through Socket.IO to the room of that user.
M|What is the difference between users and patients in the database?|users are accounts for signing in. patients are medical records. A patient without a phone has a record, but no account.
E|What does the nurse do in the app?|Check-in, readings, vaccines and follow-up jobs.
M|How is a new staff member added?|The administrator opens Staff, enters name, role and email, and gives a first password. The person can change it under Settings. After a password reset they must.
M|What is the audit log?|A list of important actions: who, what, when. It cannot be edited in the app.
M|How does dark mode work?|A class on the page switches the colours, and the choice is saved for the user.
M|What happens to very old data?|Codes and limit counters are deleted by themselves. Medical data stays.`,
};

export const groups = Object.entries(text).map(([name, rows]) => {
  const [title, about] = name.split("|");
  return { title, about, items: rows.trim().split("\n").map((row) => { const [level, question, answer] = row.split("|"); if (!LEVEL[level] || !answer) throw new Error(row); return [LEVEL[level], question, answer]; }) };
});
export const total = groups.reduce((sum, group) => sum + group.items.length, 0);

const html = (words) => t(words);
export const questionBlocks = (index) => {
  const { title, items } = groups[index];
  const first = groups.slice(0, index).reduce((sum, group) => sum + group.items.length, 1);
  return [`<h3 class="keep" id="g${index + 1}">${html(title)}</h3>`, `<div class="qas" data-split>${items.map(([level, question, answer], at) => `<dl class="qa" data-level="${level}"><dt><b>${first + at}</b><span>${html(question)}</span><i class="lv ${level}">${level}</i></dt><dd>${html(answer)}</dd></dl>`).join("")}</div>`];
};

const rapid = `Full form of RHMS?|Rural Primary Health and Visit History Management System
What stack?|MERN
Which database?|MongoDB (NoSQL), 64 collections
How many roles?|8
How many API addresses?|288, all under /api/v1
Library for passwords?|bcryptjs, cost 12
How long does an access token live?|1 hour
How long does a code work?|10 minutes, 5 tries, one use
How often does the reminder job run?|Every 60 seconds
How often does the message worker run?|Every 10 seconds
How many tries for a message?|3
Quiet hours?|9 PM to 7 AM
When is a visit marked missed?|After 8 PM
What stops double booking?|Unique index on slotKey
What stops double reminders?|Unique dedupeKey
Input validation?|Zod
Live updates?|Socket.IO
Which email company?|Brevo
Is SMS connected?|No, only the code is ready
Where is the frontend hosted?|Render, static site
Where is the database hosted?|MongoDB Atlas
Migration tool?|migrate-mongo, 14 migrations
Browser testing tool?|Playwright
Lighthouse on a phone?|95 to 98 for performance
Which languages does the app speak?|English and Tamil
Where is offline data kept?|IndexedDB
What is the APK technically?|A Trusted Web Activity
Money is stored in?|Paise, as whole numbers
What does 409 mean?|Conflict, for example the slot is taken
What is soft delete?|Hidden with deletedAt, not erased`.split("\n").map((row, index) => { const [question, answer] = row.split("|"); return [String(index + 1), question, answer]; });
if (rapid.length !== 30) throw new Error(`${rapid.length} rapid questions`);
export const rapidBlocks = () => [table(["", "Question", "Answer"], rapid, "dense rapid")];
console.log(`${total} questions:`, Object.values(LEVEL).map((name) => `${groups.flatMap((group) => group.items).filter(([level]) => level === name).length} ${name}`).join(", "));
