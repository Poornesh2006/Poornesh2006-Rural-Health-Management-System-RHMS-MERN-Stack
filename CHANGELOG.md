# Changelog

## v2.1.3 - 2026-12-31

- Backups are really encrypted now (AES-256-GCM). Before, the key was written inside the file
- A backup holds the whole database, uploaded reports included, and is opened again to prove it is complete
- An administrator can download a backup, because the server does not keep files after a restart
- `npm run db:restore` checks a backup and restores it into an empty database
- Backups made before are marked "not encrypted"; delete those files

## v2.1.2 - 2026-12-31

- Study guide of the whole project at /guide and as a PDF, with 218 questions and answers for a review, also as a PDF of their own
- Films and animated diagrams at /guide/videos; the guide for users is now at /guide/how-to
- The save button on "Register patient" stays in its place while the app looks for the same person

## v2.1.1 - 2026-12-30

- Marking a follow-up done, or removing a medicine, supplier, lab test or vaccine, no longer empties its other details
- The visit summary lists the patient's recorded allergies and long-term conditions
- Collecting a lab specimen records the specimen type set for that test
- A missing or wrong value, or an unknown record number, gives a clear message
- Top bars fit in Tamil on laptops, and the centre's name is no longer cut off
- A page that could not load without internet fills in by itself when the connection is back
- The starting data can be added right after the migrations run

## v2.1.0 - 2026-12-30

- One clinic address, kept in the database and shown everywhere; the administrator edits it in Settings
- 12 doctors in 8 departments, nurses, village health nurses and more patients, with an "Our Doctors" section and booking by department
- First name, initial and title are separate; names show in Tamil script on Tamil screens, messages and papers
- Installable app: an Install button, a "Get the app" page in both languages, and a signed Android app file
- App versions live in the database; the administrator adds new ones in Settings and older Android apps show "Update available"
- People stay signed in while they keep using the app
- Project name and team credits on the About page and in the documents

## v2.0.1 - 2026-12-30

- Project guide as a PDF and at /guide, with short films of the main tasks
- The home page shows the visit a patient booked, not only the one the doctor planned
- The welcome notification names the clinic
- The reminder log shows proper names for birthday, yearly check-up and feedback messages
- Clearer notice when there is no internet

## v2.0.0 - 2026-12-30

- Every screen uses the database, with migrations and a realistic starting data set
- Automatic email, SMS, WhatsApp, in-app and phone messages, with a Message Center and announcements
- Sign-up and sign-in with one-time codes
- Front desk check-in with QR cards, waiting-room screen, consultation desk, billing with receipts and UPI
- Medical timeline, visit feedback, clinic overview, archive and restore
- New design with dark mode, public pages, installable app, checks on phones, tablets and computers
- Reports, prescriptions, receipts and referral letters as clean PDFs
- All packages updated; no known security problems
- Hosting on Render with checks on every push

## v1.0.0-rc.1 - 2026-08-05

- Consolidated RHMS into a presentation-ready academic release
- Added about-project page and showcase navigation
- Added documentation pack for report, viva, demo, API, database, and submission references
- Added release notes and version metadata
- Preserved prior foundations for patient, queue, clinical, pharmacy, lab, vaccination, analytics, offline, platform, and AI review workflows
- Replaced remaining mock-driven dashboard doctor and notification summary panels with backend-backed data
- Added final stabilization, UAT, audit, release-candidate, and handover documentation
