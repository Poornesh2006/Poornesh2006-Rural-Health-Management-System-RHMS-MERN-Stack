/*
 * Starts an API for the browser checks on port 5055 with its own database,
 * freshly migrated and seeded. The clinic's database is never touched.
 */
import { execFileSync, spawn } from "node:child_process";
import { readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { SITE, STAFF_PASSWORD, PATIENT_PASSWORD, DATABASE_URL } from "./settings.js";

const backend = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "backend");
const env = {
  ...process.env,
  PORT: "5055",
  NODE_ENV: "development",
  MONGODB_URI: DATABASE_URL,
  JWT_SECRET: "browser-checks-only-secret-value-0123456789",
  JWT_EXPIRES_IN: "4h",
  CORS_ORIGIN: SITE,
  FRONTEND_URL: SITE,
  SEED_STAFF_PASSWORD: STAFF_PASSWORD,
  SEED_PATIENT_PASSWORD: PATIENT_PASSWORD,
  EMAIL_PROVIDER: "preview",
  SMS_PROVIDER: "preview",
  WHATSAPP_PROVIDER: "preview",
  REQUESTS_PER_MINUTE: "100000",
  LOG_LEVEL: "error",
};
const run = (...args) => execFileSync(process.execPath, args, { cwd: backend, env, stdio: "inherit" });
// Sign-ins kept from an earlier run belong to the old data.
for (const file of readdirSync(tmpdir())) if (/^rhms-session-.*5055/.test(file)) rmSync(join(tmpdir(), file));
run("../node_modules/migrate-mongo/bin/migrate-mongo.js", "up");
run("src/scripts/seed.js", "--reset");
const server = spawn(process.execPath, ["src/server.js"], { cwd: backend, env, stdio: "inherit" });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill());
server.on("exit", (code) => process.exit(code ?? 0));
