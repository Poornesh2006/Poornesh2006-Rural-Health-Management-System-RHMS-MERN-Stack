/*
 * The Android app file (APK). See android/README.md for the steps.
 *
 *   node scripts/android-app.mjs key              makes the signing key, once
 *   node scripts/android-app.mjs version 1.1.0    sets the next version
 *   node scripts/android-app.mjs sign             fetches the newest build from GitHub, signs it here
 *                                                 and puts it in frontend/public/downloads
 *
 * The signing key stays in RHMS-Signing-Key in your home folder. It is never
 * put in the project or sent anywhere. Without it, phones refuse updates.
 */
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir, userInfo } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PACKAGE = "com.onrender.rhmsvillageclinic";
const keyFolder = process.env.RHMS_SIGNING_KEY || path.join(homedir(), "RHMS-Signing-Key");
const keyFile = path.join(keyFolder, "rhms-android.p12");
const passwordFile = path.join(keyFolder, "password.txt");
const certificate = path.join(keyFolder, "certificate.pem");
const versionFile = path.join(root, "android", "version.properties");
const downloads = path.join(root, "frontend", "public", "downloads");
const run = (command, args, options = {}) => execFileSync(command, args, { cwd: root, encoding: "utf8", ...options });

/** Git for Windows brings its own openssl. */
function openssl() {
  const candidates = ["openssl", "C:/Program Files/Git/mingw64/bin/openssl.exe", "C:/Program Files/Git/usr/bin/openssl.exe"];
  const found = candidates.find((name) => {
    try {
      return Boolean(execFileSync(name, ["version"], { stdio: "pipe" }));
    } catch {
      return false;
    }
  });
  if (!found) throw new Error("openssl was not found. It comes with Git for Windows.");
  return found;
}

function makeKey() {
  if (existsSync(keyFile)) return console.log(`The signing key is already there: ${keyFolder}`);
  mkdirSync(keyFolder, { recursive: true });
  // Only this Windows account may open the folder.
  if (process.platform === "win32") run("icacls", [keyFolder, "/inheritance:r", "/grant:r", `${userInfo().username}:(OI)(CI)F`], { stdio: "pipe" });
  writeFileSync(passwordFile, randomBytes(24).toString("base64url"), { mode: 0o600 });
  const tool = openssl();
  const privateKey = path.join(keyFolder, "key.tmp");
  try {
    run(tool, ["req", "-x509", "-newkey", "rsa:4096", "-sha256", "-days", "10950", "-nodes", "-keyout", privateKey, "-out", certificate, "-subj", "/CN=RHMS"], { stdio: "pipe", env: { ...process.env, MSYS_NO_PATHCONV: "1" } });
    run(tool, ["pkcs12", "-export", "-inkey", privateKey, "-in", certificate, "-name", "rhms", "-out", keyFile, "-passout", `file:${passwordFile}`], { stdio: "pipe" });
  } finally {
    rmSync(privateKey, { force: true });
  }
  linkWebsite();
  console.log(`Made the signing key in ${keyFolder}\nCopy that folder to a safe place, such as a USB stick. If it is lost, the app cannot be updated.`);
}

/** The website names the key it trusts, so the app opens without a browser bar. */
function linkWebsite() {
  const der = Buffer.from(readFileSync(certificate, "utf8").replace(/-----[^-]+-----|\s/g, ""), "base64");
  const fingerprint = createHash("sha256").update(der).digest("hex").toUpperCase().match(/../g).join(":");
  const folder = path.join(root, "frontend", "public", ".well-known");
  mkdirSync(folder, { recursive: true });
  const statement = [{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: PACKAGE, sha256_cert_fingerprints: [fingerprint] } }];
  writeFileSync(path.join(folder, "assetlinks.json"), `${JSON.stringify(statement, null, 2)}\n`);
}

const readVersion = () => Object.fromEntries(readFileSync(versionFile, "utf8").split(/\r?\n/).filter((line) => /^\w+=/.test(line)).map((line) => line.split("=")));

function setVersion() {
  const next = process.argv[3];
  if (!/^\d+\.\d+\.\d+$/.test(next || "")) throw new Error("Write the version like 1.1.0");
  const code = Number(readVersion().versionCode) + 1;
  writeFileSync(versionFile, readFileSync(versionFile, "utf8").replace(/versionName=.*/, `versionName=${next}`).replace(/versionCode=.*/, `versionCode=${code}`));
  console.log(`Next version: ${next} (number ${code}). Commit and push, wait for "Android app" on GitHub, then run: node scripts/android-app.mjs sign`);
}

function sign() {
  if (!existsSync(keyFile)) throw new Error(`The signing key is not in ${keyFolder}. Put your saved copy back there.`);
  const { versionName, versionCode } = readVersion();
  const [build] = JSON.parse(run("gh", ["run", "list", "--workflow=android-app.yml", "--status=success", "-L", "1", "--json", "databaseId,headSha"]));
  if (!build) throw new Error("GitHub has no finished build yet.");
  const folder = mkdtempSync(path.join(tmpdir(), "rhms-apk-"));
  try {
    run("gh", ["run", "download", String(build.databaseId), "-n", "rhms-android", "-D", folder]);
    for (const line of readFileSync(path.join(folder, "SHA256SUMS"), "utf8").trim().split("\n")) {
      const [sum, name] = line.trim().split(/\s+\*?/);
      if (createHash("sha256").update(readFileSync(path.join(folder, name))).digest("hex") !== sum) throw new Error(`${name} did not arrive whole.`);
    }
    if (!readFileSync(path.join(folder, "version.properties"), "utf8").includes(`versionCode=${versionCode}`)) throw new Error(`The newest build is not version ${versionName}. Push the change and wait for GitHub.`);
    mkdirSync(downloads, { recursive: true });
    const name = `rhms-${versionName}.apk`;
    const signed = path.join(downloads, name);
    const signer = path.join(folder, "apksigner.jar");
    run("java", ["-jar", signer, "sign", "--ks", keyFile, "--ks-type", "PKCS12", "--ks-key-alias", "rhms", "--ks-pass", `file:${passwordFile}`, "--v4-signing-enabled", "false", "--out", signed, path.join(folder, "rhms-unsigned.apk")]);
    console.log(run("java", ["-jar", signer, "verify", "--verbose", "--min-sdk-version", "24", signed]).split("\n").filter((line) => /^Verif|: true/.test(line)).join("\n"));
    for (const old of readdirSync(downloads)) if (/^rhms-.*\.apk$/.test(old) && old !== name) rmSync(path.join(downloads, old));
    console.log(`\nReady: frontend/public/downloads/${name}\nAfter it is on the website, add it under Settings -> App versions:\n  Version          ${versionName}\n  Version number   ${versionCode}\n  Download link    /downloads/${name}\n  Size in bytes    ${statSync(signed).size}`);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const step = { key: makeKey, version: setVersion, sign }[process.argv[2]];
if (!step) console.log("Use one of: key, version, sign");
else {
  try {
    step();
  } catch (error) {
    console.error(error.stderr || error.message);
    process.exitCode = 1;
  }
}
