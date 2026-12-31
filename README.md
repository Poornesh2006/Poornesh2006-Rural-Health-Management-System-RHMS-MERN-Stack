# RHMS – Rural Primary Health and Visit History Management System

A complete clinic system for rural primary health centres: patients book visits and get medicine reminders on their phone, and the clinic runs its front desk, consultations, pharmacy, laboratory, vaccination and billing in one place. English and Tamil.

**Live site:** https://rhms-village-clinic.onrender.com (the free server may need a minute to wake up)

**Study guide:** [read it online](https://rhms-village-clinic.onrender.com/guide/) or [open the PDF](docs/RHMS-Study-Guide.pdf). It explains the whole project: features, code, database, API, reminders and security, with [films](https://rhms-village-clinic.onrender.com/guide/videos/) and [questions for a review](docs/RHMS-Viva-QA.pdf).

**How to use the app:** [read it online](https://rhms-village-clinic.onrender.com/guide/how-to/) or [open the PDF](docs/Project-Guide.pdf). It explains every role step by step, with pictures.

| Patient home | Front desk check-in | Consultation |
| --- | --- | --- |
| ![Patient home on a phone](docs/screenshots/pixel/patient-home.jpg) | ![Check-in on a phone](docs/screenshots/pixel/receptionist-check-in.jpg) | ![Consultation on a phone](docs/screenshots/iphone-15-pro/doctor-consultation.jpg) |

![Clinic overview on a laptop](docs/screenshots/laptop-chrome/admin-clinic-overview.jpg)

More devices: [docs/screenshots](docs/screenshots).

## Watch it work

| Booking a visit | A reminder arrives |
| --- | --- |
| ![Booking a visit](docs/walkthroughs/booking.gif) | ![A reminder arrives](docs/walkthroughs/reminder.gif) |
| **Prescribing, with a next visit** | **Installing the app** |
| ![Prescribing](docs/walkthroughs/doctor-prescription.gif) | ![Installing the app](docs/walkthroughs/install.gif) |
| **The Message Center** | |
| ![The Message Center](docs/walkthroughs/message-center.gif) | |

## What it does

**For patients**
- Sign up and sign in with a one-time code or a password
- Book, move and cancel visits; see the live queue on a waiting-room screen
- Medicine, refill, visit and health-reading reminders, with one tap to mark a dose taken
- Records, prescriptions, reports, bills and a medical timeline, with PDF downloads
- Health tracking (blood pressure, sugar, weight), family accounts, QR patient card, emergency contact

**For the clinic**
- Front desk: register, scan the QR card, check in, give tokens, collect payment, print receipts with a UPI link
- Doctors: today's list, consultation with vitals, prescription, lab tests and next visit
- Pharmacy, laboratory, vaccination, referrals, community work, reports (PDF, spreadsheet, CSV)
- Administrators: staff, prices, clinic overview, audit trail, archive and restore

**Messages**
- Email, SMS, WhatsApp, in-app and phone notifications in the patient's language
- Bookings, changes, reminders, missed visits, prescriptions, reports, birthdays, yearly check-ups
- Editable wording, announcements, delivery history, retries, SMS when an email fails, quiet hours from 9 PM to 7 AM, opt-out in every message
- Providers are switched in the settings file only: Brevo, Resend, SendGrid, SMTP, Twilio, MSG91, Fast2SMS, Meta WhatsApp

**Everywhere**
- Installs like an app from [the download page](https://rhms-village-clinic.onrender.com/download), or as an [Android file](android/README.md); opens without internet, light and dark, 320 px phones to large monitors

## Built with

React 19, Vite, Tailwind CSS, Socket.IO · Node.js 22, Express 5, Zod · MongoDB with Mongoose and versioned migrations · Playwright, Node test runner, Lighthouse · Render, MongoDB Atlas, GitHub Actions

## Set up on your computer

You need [Node.js 22](https://nodejs.org) and [MongoDB 7 or newer](https://www.mongodb.com/try/download/community).

```powershell
npm install
Copy-Item backend/.env.example backend/.env
```

Edit `backend/.env`: set `MONGODB_URI`, three long random secrets, and the two `SEED_…_PASSWORD` values you want to sign in with. Then:

```powershell
npm run db:migrate
npm run db:seed
npm run dev:backend
```

In a second window:

```powershell
npm run dev:frontend
```

Open http://localhost:5173. Staff emails are listed in `backend/src/seed/catalogue.js`; passwords are the ones you set. All people and clinics in the starting data are fictional. With no provider keys, messages are not sent; administrators can read them in the Message Center.

## Everyday commands

| Command | What it does |
| --- | --- |
| `npm run db:migrate` | Runs new database migrations |
| `npm run db:new -w backend -- <name>` | Creates a migration |
| `npm run db:check` | Confirms the database matches the code |
| `npm run db:seed -- --reset` | Clears the database and fills it again |
| `npm run db:docs` | Refreshes [docs/DATABASE.md](docs/DATABASE.md) |
| `npm test -w backend` | Server checks |
| `npm run e2e -w frontend` | Browser checks on every device size |
| `npm run i18n:check -w frontend` | Finds missing Tamil or English text |

## Put it online

See [docs/render-deployment.md](docs/render-deployment.md). Every push to `main` runs the checks and, when they pass, updates the live site.

## Security

Passwords and codes are hashed; every request is checked against the person's role; sign-in, codes and requests are rate limited; input is validated; medical records are archived, never erased; the site sends a strict content security policy. Keys live only in `backend/.env` and `backend/.env.live`, which Git ignores.

## More

[Database](docs/DATABASE.md) · [Architecture](docs/architecture.md) · [Settings](backend/.env.example) · [Rules for changing the project](CLAUDE.md) · [Changes](CHANGELOG.md)
