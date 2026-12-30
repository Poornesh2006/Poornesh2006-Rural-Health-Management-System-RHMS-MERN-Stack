/*
 * Puts the clinic online (or updates the settings of the live site).
 *
 *   node scripts/go-live.mjs keys       makes backend/.env.live with fresh secrets; you add the account keys
 *   node scripts/go-live.mjs add mongo  asks for a key and saves it (mongo, render, brevo, twilio or contact)
 *   node scripts/go-live.mjs database   runs the migrations, and fills the database if it is empty
 *   node scripts/go-live.mjs refill     saves a copy of the live data, then builds the clinic data again (own sign-ups are kept)
 *   node scripts/go-live.mjs deploy     creates or updates the two Render services and deploys them
 *   node scripts/go-live.mjs status     shows both services and their last deploy
 *
 * All keys stay in backend/.env.live, which Git ignores. Nothing here prints them.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const backend = path.join(root, "backend");
const file = path.join(backend, ".env.live");
const require = createRequire(path.join(backend, "package.json"));

const API_NAME = "rhms-village-clinic-api";
const SITE_NAME = "rhms-village-clinic";
const secret = () => randomBytes(32).toString("hex");

function makeKeys() {
  if (existsSync(file)) return console.log("backend/.env.live is already there; nothing changed.");
  const push = require("web-push").generateVAPIDKeys();
  writeFileSync(
    file,
    `# PRIVATE keys for the live site. Never share or commit this file.

# ===== 1. Fill in these lines ===============================================
# MongoDB Atlas: Connect -> Drivers -> copy the address, put your database
# password in it, and add the name rhms before the question mark:
#   mongodb+srv://USER:PASSWORD@cluster.xxxxx.mongodb.net/rhms?retryWrites=true
MONGODB_URI=
# Render: Account settings -> API keys
RENDER_API_KEY=
# Brevo: SMTP & API -> API keys (starts with xkeysib-). EMAIL_FROM is the address you confirmed there.
BREVO_API_KEY=
EMAIL_FROM=
# Twilio: Console home page
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
# Where the real check message goes (phone with +91)
CHECK_PHONE=
CHECK_EMAIL=

# ===== 2. Made for you: leave as they are ===================================
JWT_SECRET=${secret()}
JWT_REFRESH_SECRET=${secret()}
BACKUP_ENCRYPTION_KEY=${secret()}
MESSAGE_WEBHOOK_SECRET=${secret()}
JOBS_SECRET=${secret()}
PUSH_PUBLIC_KEY=${push.publicKey}
PUSH_PRIVATE_KEY=${push.privateKey}
# Sign-in passwords for the live site: staff accounts, then patient accounts
SEED_STAFF_PASSWORD=Care-${randomBytes(6).toString("base64url")}-7
SEED_PATIENT_PASSWORD=Well-${randomBytes(6).toString("base64url")}-4
`,
  );
  console.log("Made backend/.env.live. Fill in part 1.");
}

function readKeys(...needed) {
  if (!existsSync(file)) throw new Error("Run first: node scripts/go-live.mjs keys");
  const keys = require("dotenv").parse(readFileSync(file));
  const missing = needed.filter((name) => !keys[name]);
  if (missing.length) throw new Error(`Still empty in backend/.env.live: ${missing.join(", ")}`);
  return keys;
}

/** Asks one question. Secrets show as nothing while they are typed or pasted. */
function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const input = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    process.stdout.write(question);
    if (hidden) input._writeToOutput = () => {};
    input.question("", (answer) => {
      input.close();
      if (hidden) process.stdout.write(answer.trim() ? "(received)\n" : "(nothing entered)\n");
      resolve(answer.trim().replace(/^["']|["']$/g, ""));
    });
  });
}

function saveKeys(values) {
  if (!existsSync(file)) makeKeys();
  let text = readFileSync(file, "utf8");
  for (const [name, value] of Object.entries(values)) {
    const line = `${name}=${value}`;
    const pattern = new RegExp(`^${name}=.*$`, "m");
    text = pattern.test(text) ? text.replace(pattern, () => line) : `${text.trimEnd()}\n${line}\n`;
  }
  writeFileSync(file, text);
  console.log(`Saved: ${Object.keys(values).join(", ")}`);
}

/** Puts the user name, password and database name into the address Atlas gives. */
function atlasAddress(address, password) {
  const parts = address.replace(/^MONGODB_URI=/, "").match(/^mongodb\+srv:\/\/(?:(.*)@)?([^/@?]+)\/?[^?]*(\?.*)?$/);
  if (!parts) return "";
  const user = (parts[1] || "").split(":")[0].replace(/[<>]/g, "");
  const name = !user || user === "db_username" ? "rhms" : user;
  return `mongodb+srv://${name}:${encodeURIComponent(password)}@${parts[2]}/rhms${parts[3] || "?retryWrites=true&w=majority"}`;
}

const questions = {
  async mongo() {
    const address = await ask("Paste the address that starts with mongodb+srv:// and press Enter:\n", { hidden: true });
    if (!atlasAddress(address, "x")) throw new Error("That isn't a mongodb+srv:// address. Copy it again from Connect -> Drivers, then run this again.");
    const password = await ask("Paste the database user's password and press Enter:\n", { hidden: true });
    if (!password || /[<>]/.test(password)) throw new Error("The password is missing. Run this again.");
    return { MONGODB_URI: atlasAddress(address, password) };
  },
  async render() {
    const key = await ask("Paste the Render API key (rnd_...) and press Enter:\n", { hidden: true });
    if (!key.startsWith("rnd_")) throw new Error("A Render key starts with rnd_. Copy it again.");
    return { RENDER_API_KEY: key };
  },
  async brevo() {
    const key = await ask("Paste the Brevo API key (xkeysib-...) and press Enter:\n", { hidden: true });
    if (!key.startsWith("xkeysib-")) throw new Error("A Brevo API key starts with xkeysib-. Use the API Keys tab, not SMTP.");
    const from = await ask("The email address you confirmed in Brevo: ");
    if (!/^\S+@\S+\.\S+$/.test(from)) throw new Error("That isn't an email address.");
    return { BREVO_API_KEY: key, EMAIL_FROM: from };
  },
  async twilio() {
    const sid = await ask("Account SID (AC...): ");
    const token = await ask("Paste the Auth Token and press Enter:\n", { hidden: true });
    const phone = (await ask("Twilio phone number (+...): ")).replace(/[\s()-]/g, "");
    if (!sid.startsWith("AC") || !token || !/^\+\d{8,15}$/.test(phone)) throw new Error("One of these doesn't look right. Run this again.");
    return { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_PHONE_NUMBER: phone };
  },
  async contact() {
    const phone = (await ask("Your mobile number with +91: ")).replace(/[\s-]/g, "");
    const email = await ask("Your email address: ");
    if (!/^\+\d{10,15}$/.test(phone) || !/^\S+@\S+\.\S+$/.test(email)) throw new Error("Check the number (+91 and 10 digits) and the email, then run this again.");
    return { CHECK_PHONE: phone, CHECK_EMAIL: email };
  },
};

async function addKeys() {
  const wanted = questions[process.argv[3]];
  if (!wanted) throw new Error(`Use: node scripts/go-live.mjs add ${Object.keys(questions).join(" | ")}`);
  saveKeys(await wanted());
}

function liveDatabase() {
  const keys = readKeys("MONGODB_URI", "SEED_STAFF_PASSWORD", "SEED_PATIENT_PASSWORD");
  if (!/\.net\/[\w-]+/.test(keys.MONGODB_URI)) throw new Error("MONGODB_URI needs a database name: ...mongodb.net/rhms?...");
  const env = { ...process.env, ...keys, NODE_ENV: "production", TZ: "Asia/Kolkata" };
  const npm = (args) => spawnSync("npm", args, { cwd: root, env, stdio: "inherit", shell: true }).status;
  if (npm(["run", "db:migrate"]) !== 0) throw new Error("The migrations did not finish.");
  if (npm(["run", "db:check"]) !== 0) throw new Error("The database check failed.");
  return { keys, npm };
}

function prepareDatabase() {
  // Refuses by itself when the database already has data.
  liveDatabase().npm(["run", "db:seed", "--", "--force"]);
}

/** Copies every collection to backend/backups/ (private: ignored by Git). */
async function saveCopy() {
  const { MONGODB_URI } = readKeys("MONGODB_URI");
  const mongoose = require("mongoose");
  const { EJSON } = mongoose.mongo.BSON;
  const connection = await mongoose.createConnection(MONGODB_URI).asPromise();
  const copy = {};
  for (const { name } of await connection.db.listCollections({}, { nameOnly: true }).toArray()) if (!name.startsWith("system.")) copy[name] = await connection.db.collection(name).find().toArray();
  await connection.close();
  const target = path.join(backend, "backups", `live-${new Date().toISOString().replace(/[:.]/g, "-")}.json.gz`);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, gzipSync(EJSON.stringify(copy, { relaxed: false })));
  const back = EJSON.parse(gunzipSync(readFileSync(target)).toString(), { relaxed: false });
  for (const [name, rows] of Object.entries(copy)) if (back[name]?.length !== rows.length) throw new Error(`The copy of ${name} is not complete.`);
  console.log(`Saved ${Object.values(copy).reduce((sum, rows) => sum + rows.length, 0)} rows from ${Object.keys(copy).length} collections to ${path.relative(root, target)}`);
}

async function refill() {
  await saveCopy();
  const { npm } = liveDatabase();
  if (npm(["run", "db:seed", "--", "--force", "--reset", "--keep-sign-ups"]) !== 0) throw new Error("The data was not rebuilt. Use the saved copy.");
}

async function render(method, url, body) {
  const response = await fetch(`https://api.render.com/v1${url}`, {
    method,
    headers: { authorization: `Bearer ${readKeys("RENDER_API_KEY").RENDER_API_KEY}`, "content-type": "application/json", accept: "application/json" },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Render said ${response.status} to ${method} ${url}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

const findService = async (name) => (await render("GET", `/services?name=${name}&limit=1`))[0]?.service;
const asList = (values) => Object.entries(values).filter(([, value]) => value).map(([key, value]) => ({ key, value: String(value) }));

/** Asks Brevo to tell the site which emails arrived and which were refused. */
async function connectDeliveryReports(keys, apiUrl) {
  const brevo = async (method, url, body) => {
    const response = await fetch(`https://api.brevo.com/v3${url}`, { method, headers: { "api-key": keys.BREVO_API_KEY, "content-type": "application/json" }, body: body && JSON.stringify(body) });
    const text = await response.text();
    // Brevo answers "not found" when there are no webhooks yet.
    if (!response.ok && !/not.?found/i.test(text)) throw new Error(`Brevo said ${response.status}: ${text.slice(0, 200)}`);
    return text ? JSON.parse(text) : {};
  };
  const start = `${apiUrl}/api/v1/webhooks/messages/brevo/`;
  const settings = { url: start + keys.MESSAGE_WEBHOOK_SECRET, description: "RHMS delivery reports", events: ["delivered", "hardBounce", "softBounce", "blocked", "invalid"] };
  const mine = ((await brevo("GET", "/webhooks?type=transactional")).webhooks || []).find((item) => item.url.startsWith(start));
  if (mine) await brevo("PUT", `/webhooks/${mine.id}`, settings);
  else await brevo("POST", "/webhooks", { ...settings, type: "transactional" });
}

async function deploy() {
  const keys = readKeys("MONGODB_URI", "RENDER_API_KEY");
  const repo = execFileSync("git", ["remote", "get-url", "origin"], { cwd: root, encoding: "utf8" }).trim().replace(/\.git$/, "");
  const ownerId = (await render("GET", "/owners?limit=1"))[0].owner.id;
  const shared = { ownerId, repo, branch: "main", autoDeployTrigger: "checksPass" };

  // 1. The server. Its address is needed by the website, and the other way round.
  let api = await findService(API_NAME);
  if (!api) {
    const made = await render("POST", "/services", {
      ...shared,
      type: "web_service",
      name: API_NAME,
      envVars: asList({ NODE_ENV: "production" }),
      serviceDetails: {
        runtime: "node",
        plan: "free",
        region: "singapore",
        healthCheckPath: "/health/ready",
        envSpecificDetails: { buildCommand: "npm ci --omit=dev -w backend --include-workspace-root", startCommand: "npm run db:migrate && npm run start:backend" },
      },
    });
    api = made.service;
  }
  const apiUrl = api.serviceDetails.url;
  const host = new URL(apiUrl).host;

  // 2. The website.
  let site = await findService(SITE_NAME);
  const siteVars = asList({ VITE_API_URL: `${apiUrl}/api/v1`, NODE_VERSION: "22" });
  if (!site) {
    const policy = `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://${host} wss://${host}; frame-src https://www.openstreetmap.org; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`;
    const header = (name, value, where = "/*") => ({ path: where, name, value });
    const made = await render("POST", "/services", {
      ...shared,
      type: "static_site",
      name: SITE_NAME,
      envVars: siteVars,
      serviceDetails: {
        buildCommand: "npm ci && npm run build:frontend",
        publishPath: "frontend/dist",
        routes: [{ type: "rewrite", source: "/*", destination: "/index.html" }],
        headers: [
          header("Content-Security-Policy", policy),
          header("X-Content-Type-Options", "nosniff"),
          header("X-Frame-Options", "DENY"),
          header("Referrer-Policy", "strict-origin-when-cross-origin"),
          header("Permissions-Policy", "camera=(self), microphone=(), geolocation=(), payment=()"),
          header("Cache-Control", "public, max-age=31536000, immutable", "/assets/*"),
          header("Cache-Control", "no-cache", "/sw.js"),
        ],
      },
    });
    site = made.service;
  } else {
    await render("PUT", `/services/${site.id}/env-vars`, siteVars);
    await render("POST", `/services/${site.id}/deploys`, {});
  }
  const siteUrl = site.serviceDetails.url;

  // 3. The server's settings, now that both addresses are known.
  const passOn = ["MONGODB_URI", "JWT_SECRET", "JWT_REFRESH_SECRET", "BACKUP_ENCRYPTION_KEY", "MESSAGE_WEBHOOK_SECRET", "JOBS_SECRET", "PUSH_PUBLIC_KEY", "PUSH_PRIVATE_KEY", "BREVO_API_KEY", "EMAIL_FROM", "TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_PHONE_NUMBER"];
  await render(
    "PUT",
    `/services/${api.id}/env-vars`,
    asList({
      ...Object.fromEntries(passOn.map((name) => [name, keys[name]])),
      NODE_ENV: "production",
      NODE_VERSION: "22",
      TZ: "Asia/Kolkata",
      TRUST_PROXY_HOPS: 1,
      APP_BASE_URL: apiUrl,
      FRONTEND_URL: siteUrl,
      CORS_ORIGIN: siteUrl,
      PUSH_SUBJECT: siteUrl,
      RUN_JOBS_IN: "api",
      EMAIL_PROVIDER: keys.BREVO_API_KEY && keys.EMAIL_FROM ? "brevo" : "preview",
      SMS_PROVIDER: keys.TWILIO_ACCOUNT_SID && keys.TWILIO_AUTH_TOKEN && keys.TWILIO_PHONE_NUMBER ? "twilio" : "preview",
    }),
  );
  await render("POST", `/services/${api.id}/deploys`, {});

  if (keys.BREVO_API_KEY) await connectDeliveryReports(keys, apiUrl).catch((error) => console.log(`Delivery reports are not connected. ${error.message}`));

  // 4. GitHub wakes the server every ten minutes so reminders go out on time.
  try {
    execFileSync("gh", ["variable", "set", "API_URL", "--body", apiUrl], { cwd: root });
    execFileSync("gh", ["secret", "set", "JOBS_SECRET"], { cwd: root, input: keys.JOBS_SECRET });
  } catch {
    console.log("Could not set API_URL and JOBS_SECRET on GitHub; add them under Settings -> Secrets and variables -> Actions.");
  }
  console.log(`Website: ${siteUrl}\nServer:  ${apiUrl}`);
}

async function status() {
  for (const name of [API_NAME, SITE_NAME]) {
    const service = await findService(name);
    if (!service) {
      console.log(`${name}: not created yet`);
      continue;
    }
    const [last] = await render("GET", `/services/${service.id}/deploys?limit=1`);
    console.log(`${name}: ${last?.deploy.status} ${last?.deploy.id} ${service.serviceDetails.url}`);
  }
}

const steps = { keys: makeKeys, add: addKeys, database: prepareDatabase, refill, deploy, status };
const step = steps[process.argv[2]];
if (!step) console.log("Use one of: keys, add, database, refill, deploy, status");
else {
  try {
    await step();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
