/*
 * Shared set-up for the automated checks. They run against their own
 * database (never the clinic's), which is emptied and migrated first.
 */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const uri = process.env.TEST_MONGODB_URI || "mongodb://localhost:27017/rhms_automated_checks";
if (!/automated_checks/.test(uri)) throw new Error('The database name must contain "automated_checks", because it is emptied first.');

// Set before anything reads backend/.env (dotenv keeps values that already exist).
Object.assign(process.env, {
  NODE_ENV: "test",
  MONGODB_URI: uri,
  JWT_SECRET: "automated-checks-only-secret-value-0123456789",
  EMAIL_PROVIDER: "preview",
  SMS_PROVIDER: "preview",
  WHATSAPP_PROVIDER: "preview",
  MESSAGE_WEBHOOK_SECRET: "webhook-secret-for-checks",
  JOBS_SECRET: "jobs-secret-for-checks",
  REMINDER_TEST_MODE: "true",
  LOG_LEVEL: "silent",
});

const { default: mongoose } = await import("mongoose");
mongoose.set("autoIndex", false);
await mongoose.connect(uri);
await mongoose.connection.db.dropDatabase();
execFileSync(process.execPath, [path.join(backendDir, "../node_modules/migrate-mongo/bin/migrate-mongo.js"), "up"], { cwd: backendDir, env: process.env, stdio: "pipe" });

const { app } = await import("../src/app.js");
const { default: bcrypt } = await import("bcryptjs");
const { User } = await import("../src/models/user.model.js");
const { MessageOutbox } = await import("../src/models/message-outbox.model.js");

const server = app.listen(0);
const base = () => `http://127.0.0.1:${server.address().port}`;

/** Calls the API and returns { status, body }. */
export async function api(method, url, { token, body, headers = {} } = {}) {
  const response = await fetch(`${base()}/api/v1${url}`, {
    method,
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const type = response.headers.get("content-type") || "";
  return { status: response.status, headers: response.headers, body: type.includes("json") ? await response.json() : Buffer.from(await response.arrayBuffer()) };
}

export const PASSWORD = "Correct-Horse-9";

/** Creates a staff account and signs in. */
export async function staff(role, name = role) {
  const email = `${name.toLowerCase().replace(/\W+/g, ".")}@clinic.example.com`;
  const user = await User.create({ fullName: name, email, phone: `94431${String(Math.floor(Math.random() * 1e5)).padStart(5, "0")}`, role, passwordHash: await bcrypt.hash(PASSWORD, 4), isActive: true });
  const session = await api("POST", "/auth/login", { body: { identifier: email, email, password: PASSWORD } });
  return { id: String(user._id), email, token: session.body.data?.accessToken || session.body.data?.token };
}

/** The newest one-time code that was "sent" (kept in the preview table, since no provider is connected). */
export async function latestCode() {
  const row = await MessageOutbox.findOne({ body: /\b\d{6}\b/ }).sort({ createdAt: -1 }).lean();
  return row.body.match(/\b\d{6}\b/)[0];
}

export async function closeAll() {
  server.close();
  server.closeAllConnections();
  await mongoose.disconnect();
}
