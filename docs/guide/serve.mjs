/*
 * Starts a private copy of the app to photograph: its own database with the
 * fictional clinic, and a small mailbox so the emails the app writes can be
 * photographed too (nothing leaves this computer).
 *   node docs/guide/serve.mjs
 */
import { execFileSync, spawn } from "node:child_process";
import { readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PATIENT_PASSWORD, STAFF_PASSWORD } from "../../frontend/e2e/settings.js";
import { API, DATABASE, LIVE, MAIL, ROOT, SITE } from "./settings.mjs";

/** Quoted-printable or base64 email part to text. */
function decode(body, encoding) {
  if (/base64/i.test(encoding)) return Buffer.from(body, "base64").toString("utf8");
  if (!/quoted/i.test(encoding)) return body;
  return Buffer.from(body.replace(/=\r?\n/g, "").replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))), "latin1").toString("utf8");
}
const words = (text) => text.replace(/\r?\n\s+/g, " ").replace(/\?=\s+=\?/g, "?==?").replace(/=\?utf-8\?([QB])\?(.*?)\?=/gi, (_, kind, value) => decode(kind.toUpperCase() === "B" ? value : value.replace(/_/g, " "), kind.toUpperCase() === "B" ? "base64" : "quoted"));

let count = 0;
function keep(raw) {
  const header = (name) => words(raw.match(new RegExp(`^${name}: ((?:.*)(?:\\r?\\n[ \\t].*)*)`, "im"))?.[1] || "");
  const part = raw.split(/\r?\n--/).find((item) => /content-type: text\/html/i.test(item)) || raw;
  const [head, ...rest] = part.split(/\r?\n\r?\n/);
  const html = decode(rest.join("\r\n\r\n"), head.match(/transfer-encoding: (\S+)/i)?.[1] || "");
  count += 1;
  writeFileSync(join(MAIL, `${String(count).padStart(3, "0")}.json`), JSON.stringify({ at: new Date(), from: header("From"), to: header("To"), subject: header("Subject"), html }));
}
createServer((socket) => {
  let data = "";
  let reading = false;
  socket.setEncoding("latin1");
  socket.write("220 mailbox\r\n");
  socket.on("error", () => {});
  socket.on("data", (chunk) => {
    data += chunk;
    if (reading) {
      if (!data.includes("\r\n.\r\n")) return;
      keep(data.slice(0, data.indexOf("\r\n.\r\n")).replace(/\r\n\.\./g, "\r\n."));
      data = "";
      reading = false;
      socket.write("250 saved\r\n");
      return;
    }
    for (let end = data.indexOf("\r\n"); end >= 0 && !reading; end = data.indexOf("\r\n")) {
      const line = data.slice(0, end).toUpperCase();
      data = data.slice(end + 2);
      if (line === "DATA") reading = true;
      socket.write(line === "DATA" ? "354 go on\r\n" : line === "QUIT" ? "221 bye\r\n" : "250 ok\r\n");
    }
  });
}).listen(2526);

const backend = join(ROOT, "backend");
const env = {
  ...process.env,
  PORT: "5055",
  NODE_ENV: "development",
  MONGODB_URI: DATABASE,
  JWT_SECRET: "guide-pictures-only-secret-value-0123456789",
  JWT_EXPIRES_IN: "12h",
  CORS_ORIGIN: SITE,
  FRONTEND_URL: LIVE,
  SEED_STAFF_PASSWORD: STAFF_PASSWORD,
  SEED_PATIENT_PASSWORD: PATIENT_PASSWORD,
  EMAIL_PROVIDER: "smtp",
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: "2526",
  SMTP_USER: "",
  SMTP_PASS: "",
  EMAIL_FROM: "clinic@kallurphc.example",
  // Same as the live site today: email is connected, SMS is not.
  SMS_PROVIDER: "twilio",
  TWILIO_ACCOUNT_SID: "",
  TWILIO_AUTH_TOKEN: "",
  WHATSAPP_PROVIDER: "preview",
  REQUESTS_PER_MINUTE: "100000",
  LOG_LEVEL: "error",
};
for (const file of readdirSync(MAIL)) rmSync(join(MAIL, file));
for (const file of readdirSync(tmpdir())) if (/^rhms-session-.*5055/.test(file)) rmSync(join(tmpdir(), file));
const run = (...args) => execFileSync(process.execPath, args, { cwd: backend, env, stdio: "inherit" });
run("../node_modules/migrate-mongo/bin/migrate-mongo.js", "up");
run("src/scripts/seed.js", "--reset");
const vite = join(ROOT, "node_modules/vite/bin/vite.js");
execFileSync(process.execPath, [vite, "build", "--outDir", ".e2e-dist"], { cwd: join(ROOT, "frontend"), env: { ...process.env, VITE_API_URL: API }, stdio: "inherit" });

const children = [
  spawn(process.execPath, ["src/server.js"], { cwd: backend, env, stdio: "inherit" }),
  spawn(process.execPath, [vite, "preview", "--outDir", ".e2e-dist", "--port", "4173", "--strictPort"], { cwd: join(ROOT, "frontend"), stdio: "inherit" }),
];
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => (children.forEach((child) => child.kill()), process.exit(0)));
