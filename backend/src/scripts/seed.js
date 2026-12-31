/*
 * `npm run db:seed` — fills an empty database with a complete, realistic,
 * fictional clinic so every screen has something to show.
 *
 *   npm run db:seed              only runs on an empty database
 *   npm run db:seed -- --reset   clears every collection first (keeps the migration log)
 *   --keep-sign-ups              with --reset: people who signed up themselves keep their account
 *   --force                      also needed to run when NODE_ENV=production
 *
 * Passwords come from .env (SEED_STAFF_PASSWORD, SEED_PATIENT_PASSWORD) and
 * are never printed. Dates are relative to today, so the data always looks
 * current. The same run always produces the same data (fixed random seed).
 *
 * Rule (see CLAUDE.md): when a schema changes, update the builders in src/seed/.
 */
import "dotenv/config";
import mongoose from "mongoose";
import { DateTime } from "luxon";
import { env } from "../config/env.js";
import { loadAllModels } from "../db/model-indexes.js";
import { pendingMigrations } from "../db/migrations-status.js";
import { buildCare } from "../seed/build-care.js";
import { buildEngagement } from "../seed/build-engagement.js";
import { buildOperations } from "../seed/build-operations.js";
import { buildCatalogues, buildOrganisationAndStaff, buildPatients } from "../seed/build-people.js";
import { readSignUps, restoreBlocks, restoreCounters, restoreSignUps } from "../seed/keep-sign-ups.js";
import { createRandom } from "../seed/random.js";
import { backupService } from "../services/backup.service.js";

mongoose.set("autoIndex", false);

const KEEP = new Set(["changelog", "changelog_lock"]);
/** Filled by a migration in a new database, and written again by the builders. */
const FROM_MIGRATIONS = ["notificationtemplates", "systemsettings", "app_releases"];
const args = new Set(process.argv.slice(2));

/** Date helpers shared by every builder ("day -3" = three days ago, clinic time). */
function createContext() {
  const zone = env.clinicTimezone || "Asia/Kolkata";
  const now = DateTime.now().setZone(zone);
  const base = now.startOf("day");
  return {
    timezone: zone,
    now,
    today: base.toISODate(),
    rnd: createRandom(20261229),
    day: (offset) => base.plus({ days: offset }).toISODate(),
    dayLabel: (offset) => base.plus({ days: offset }).toFormat("d LLL"),
    /** A moment on a given day at local "HH:mm", as a JS Date. */
    at: (offset, time) => {
      const [hour, minute] = time.split(":").map(Number);
      return base.plus({ days: offset }).set({ hour, minute }).toJSDate();
    },
    localMidnight: (offset) => base.plus({ days: offset }).toJSDate(),
  };
}

async function run() {
  if (env.nodeEnv === "production" && !args.has("--force")) {
    throw new Error("Refusing to seed a production database. Add --force if you really mean it.");
  }
  const staffPassword = process.env.SEED_STAFF_PASSWORD;
  const patientPassword = process.env.SEED_PATIENT_PASSWORD;
  if (!staffPassword || !patientPassword) {
    throw new Error("Set SEED_STAFF_PASSWORD and SEED_PATIENT_PASSWORD in backend/.env first.");
  }

  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
  const pending = await pendingMigrations();
  if (pending.length) throw new Error(`Run "npm run db:migrate" first (${pending.length} migration(s) not run).`);

  const db = mongoose.connection.db;
  const collections = (await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name).filter((name) => !KEEP.has(name) && !name.startsWith("system."));
  let hasData = false;
  for (const name of collections) if (!FROM_MIGRATIONS.includes(name) && (await db.collection(name).estimatedDocumentCount())) hasData = true;
  if (hasData && !args.has("--reset")) {
    throw new Error('The database already has data. Use "npm run db:seed -- --reset" to clear it and start again.');
  }
  const signUps = args.has("--reset") && args.has("--keep-sign-ups") ? await readSignUps(db) : null;
  if (args.has("--reset")) {
    // deleteMany keeps the collections and their indexes (made by migrations).
    for (const name of collections) await db.collection(name).deleteMany({});
    console.log(`Cleared ${collections.length} collections.`);
    if (signUps) await restoreCounters(db, signUps);
  }

  // Versions added under Settings are kept with --keep-sign-ups.
  for (const name of FROM_MIGRATIONS) if (!(signUps && name === "app_releases")) await db.collection(name).deleteMany({});

  await loadAllModels();
  const ctx = createContext();
  console.log(`Building clinic data up to ${ctx.today} (${ctx.timezone})…`);

  const org = await buildOrganisationAndStaff(ctx, { staffPassword });
  const catalogues = await buildCatalogues(ctx, org);
  const people = await buildPatients(ctx, { ...org, patientPassword });
  if (signUps) {
    await restoreSignUps(db, signUps, org);
    console.log(`Kept ${signUps.people} account(s) made by patients themselves.`);
  }
  const care = await buildCare(ctx, { ...org, ...catalogues, ...people });
  const operations = await buildOperations(ctx, { ...org, ...people });
  const engagement = await buildEngagement(ctx, { ...org, ...people });

  if (signUps) await restoreBlocks(db, signUps);

  // A real backup of the finished data, for the list under Settings. Its file stays
  // on this computer, so it is only made for a database on this computer.
  const local = ["localhost", "127.0.0.1"].includes(mongoose.connection.host);
  const backup = local ? await backupService.createBackup(null) : null;

  const { lastVisit, ...careCounts } = care;
  const counts = {
    staff: Object.keys(org.staff).length,
    patients: Object.keys(people.patients).length,
    patientLogins: Object.keys(people.logins).length,
    medicines: Object.keys(catalogues.medicines).length,
    ...careCounts,
    ...operations,
    ...engagement,
    backups: backup ? 1 : 0,
  };
  console.log("Done:");
  for (const [name, value] of Object.entries(counts)) console.log(`  ${name.padEnd(16)} ${value}`);
  console.log("\nSign in with the staff emails in src/seed/people.js or a patient phone number; passwords are the SEED_* values in .env.");
}

run()
  .catch((error) => {
    console.error(error.message);
    if (process.env.DEBUG) console.error(error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
