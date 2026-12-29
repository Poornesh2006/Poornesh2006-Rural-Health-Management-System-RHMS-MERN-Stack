/*
 * Puts the clinic online (or updates the settings of the live site).
 *
 *   node scripts/go-live.mjs keys       makes backend/.env.live with fresh secrets; you add the account keys
 *   node scripts/go-live.mjs database   runs the migrations, and fills the database if it is empty
 *   node scripts/go-live.mjs deploy     creates or updates the two Render services and deploys them
 *   node scripts/go-live.mjs status     shows both services and their last deploy
 *
 * All keys stay in backend/.env.live, which Git ignores. Nothing here prints them.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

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

function prepareDatabase() {
  const keys = readKeys("MONGODB_URI", "SEED_STAFF_PASSWORD", "SEED_PATIENT_PASSWORD");
  if (!/\.net\/[\w-]+/.test(keys.MONGODB_URI)) throw new Error("MONGODB_URI needs a database name: ...mongodb.net/rhms?...");
  const env = { ...process.env, ...keys, NODE_ENV: "production", TZ: "Asia/Kolkata" };
  const npm = (args) => spawnSync("npm", args, { cwd: root, env, stdio: "inherit", shell: true }).status;
  if (npm(["run", "db:migrate"]) !== 0) throw new Error("The migrations did not finish.");
  if (npm(["run", "db:check"]) !== 0) throw new Error("The database check failed.");
  // Refuses by itself when the database already has data.
  npm(["run", "db:seed", "--", "--force"]);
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

const steps = { keys: makeKeys, database: prepareDatabase, deploy, status };
const step = steps[process.argv[2]];
if (!step) console.log("Use one of: keys, database, deploy, status");
else {
  try {
    await step();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
