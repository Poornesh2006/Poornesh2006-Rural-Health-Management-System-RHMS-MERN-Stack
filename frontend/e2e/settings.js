/* Addresses and logins that exist only for the browser checks' own database. */
export const SITE = "http://localhost:4173";
export const DATABASE_URL = process.env.E2E_MONGODB_URI || "mongodb://localhost:27017/rhms_browser_checks";
export const STAFF_PASSWORD = "Browser-Check-Staff-7";
export const PATIENT_PASSWORD = "Browser-Check-Patient-7";
