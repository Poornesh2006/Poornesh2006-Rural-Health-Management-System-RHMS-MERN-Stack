/*
 * Makes docs/private/Credentials.pdf: the sign-in details of the live site,
 * locked with a password you type here (it is not shown, saved or sent).
 *   node scripts/private-credentials.mjs
 * The folder is in .gitignore. Keys and tokens are never put in the file.
 */
import { createWriteStream, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const keysFile = resolve(process.argv[2] || join(root, "backend/.env.live"));
const output = resolve(process.argv[3] || join(root, "docs/private/Credentials.pdf"));
if (!existsSync(keysFile)) throw new Error(`${keysFile} is missing. It holds the sign-in passwords of the live site.`);
const keys = readFileSync(keysFile, "utf8");
const read = (name) => keys.match(new RegExp(`^${name}=(.*)$`, "m"))?.[1].trim() || "(not set)";

const input = createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) });
const lines = input[Symbol.asyncIterator]();
async function askHidden(question) {
  process.stdout.write(question);
  input._writeToOutput = () => {};
  const { value = "" } = await lines.next();
  process.stdout.write(value ? "(received)\n" : "(nothing entered)\n");
  return value;
}
const password = await askHidden("Choose a password for the file (8 letters or more, it stays hidden), then press Enter:\n");
if (password.length < 8) { console.log("Too short. Nothing was made. Run the command again."); process.exit(1); }
if ((await askHidden("Type it once more:\n")) !== password) { console.log("The two did not match. Nothing was made. Run the command again."); process.exit(1); }
input.close();

mkdirSync(dirname(output), { recursive: true });
const TEAL = "#0f766e", INK = "#0f172a", SOFT = "#475569";
const doc = new PDFDocument({
  size: "A4", margin: 50, bufferPages: true, pdfVersion: "1.7ext3", // 256-bit AES
  userPassword: password, ownerPassword: password,
  info: { Title: "RHMS private sign-in details" },
});
const file = createWriteStream(output);
doc.pipe(file);
const width = doc.page.width - 100;
const room = (height) => { if (doc.y + height > doc.page.height - 60) doc.addPage(); };
const heading = (text) => { room(90); doc.moveDown(0.9).font("Helvetica-Bold").fontSize(14).fillColor(TEAL).text(text, 50); doc.moveDown(0.35); };
const text = (value) => { doc.font("Helvetica").fontSize(10).fillColor(INK).text(value, 50, doc.y, { width, lineGap: 2 }); doc.moveDown(0.4); };
const mono = (value) => {
  doc.font("Courier").fontSize(9);
  const height = doc.heightOfString(value, { width: width - 16 }) + 12;
  room(height + 8);
  const y = doc.y;
  doc.roundedRect(50, y, width, height, 4).fill("#eef2f5");
  doc.fillColor(INK).text(value, 58, y + 7, { width: width - 16 });
  doc.y = y + height + 7;
};
function table(head, rows, sizes) {
  const draw = (cells, bold) => {
    doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(9.5);
    const widths = sizes.map((part) => width * part);
    const height = Math.max(...cells.map((cell, index) => doc.heightOfString(cell, { width: widths[index] - 12 }))) + 10;
    room(height);
    const y = doc.y;
    if (bold) doc.rect(50, y, width, height).fill(TEAL);
    let x = 50;
    cells.forEach((cell, index) => { doc.fillColor(bold ? "#fff" : INK).text(cell, x + 6, y + 6, { width: widths[index] - 12 }); x += widths[index]; });
    if (!bold) doc.moveTo(50, y + height).lineTo(50 + width, y + height).lineWidth(0.5).stroke("#dfe6ea");
    doc.y = y + height;
  };
  draw(head, true);
  rows.forEach((row) => draw(row, false));
  doc.moveDown(0.6);
}

doc.rect(0, 0, doc.page.width, 92).fill(TEAL);
doc.fillColor("#fff").font("Helvetica-Bold").fontSize(20).text("RHMS: private sign-in details", 50, 30);
doc.font("Helvetica").fontSize(10.5).text("Keep this file to yourself. Do not email it or put it on GitHub.", 50, 58);
doc.y = 104;

heading("The live site");
table(["What", "Address"], [
  ["Website", "https://rhms-village-clinic.onrender.com"],
  ["Sign in", "https://rhms-village-clinic.onrender.com/login"],
  ["Guide", "https://rhms-village-clinic.onrender.com/guide/"],
  ["Server", "https://rhms-village-clinic-api.onrender.com"],
], [0.25, 0.75]);

heading("Sign-in details");
const staff = read("SEED_STAFF_PASSWORD"), patient = read("SEED_PATIENT_PASSWORD");
table(["Role", "User name", "Password"], [
  ["Administrator", "admin@rhms.example", staff],
  ["Doctor", "doctor@rhms.example", staff],
  ["Nurse", "nurse@rhms.example", staff],
  ["Reception", "reception@rhms.example", staff],
  ["Pharmacy", "pharmacy@rhms.example", staff],
  ["Laboratory", "lab@rhms.example", staff],
  ["Village health nurse", "healthworker@rhms.example", staff],
  ["Patient (Selvi)", "9876500003", patient],
  ["Patient (second)", "9876500005", patient],
], [0.23, 0.42, 0.35]);
text("These are the passwords the site started with. If you change one in the app, this file does not know the new one. All staff accounts share one password, so change them before a real clinic uses the site.");

heading("Hosting accounts (names only)");
table(["Service", "What it does", "Sign in with"], [
  ["Render", "Runs the website and the server", "GitHub"],
  ["MongoDB Atlas", "Keeps the database", "Your Atlas account"],
  ["Brevo", "Sends the emails", "Your Brevo account"],
  ["GitHub (Poornesh2006)", "Keeps the code and runs the checks", "Your GitHub account"],
  ["Twilio", "SMS and WhatsApp. Not connected yet", "No account yet"],
], [0.27, 0.45, 0.28]);

doc.addPage();
heading("Where each setting is kept");
text("Keys and tokens are not in this file on purpose. They live in two places: the file backend/.env.live on your computer, and Render > rhms-village-clinic-api > Environment.");
const both = "backend/.env.live and Render (server)";
table(["Setting", "What it is for", "Where"], [
  ["MONGODB_URI", "The address of the database", both],
  ["JWT_SECRET, JWT_REFRESH_SECRET", "Keep people signed in safely", both],
  ["BACKUP_ENCRYPTION_KEY", "Locks the backups", both],
  ["BREVO_API_KEY, EMAIL_FROM", "Sending email", both],
  ["TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER", "Sending SMS. Empty for now", both],
  ["PUSH_PUBLIC_KEY, PUSH_PRIVATE_KEY", "Phone notifications", both],
  ["MESSAGE_WEBHOOK_SECRET", "Checks delivery reports", both],
  ["JOBS_SECRET", "Lets the wake-up job run reminders", both],
  ["RENDER_API_KEY", "Lets the deploy command talk to Render", "backend/.env.live only"],
  ["SEED_STAFF_PASSWORD, SEED_PATIENT_PASSWORD", "The first passwords", "backend/.env.live only"],
  ["FRONTEND_URL, CORS_ORIGIN, APP_BASE_URL", "The addresses of the site", "Render (server)"],
  ["VITE_API_URL", "Tells the website where the server is", "Render (website)"],
], [0.38, 0.33, 0.29]);
text("After changing a value in backend/.env.live, run this in the project folder:");
mono("node scripts/go-live.mjs deploy");

heading("How to reset the administrator's password");
text("If you can still sign in as administrator: open Staff accounts, find the name, press New password and save.");
text("If you are locked out: open a terminal in the project folder. Use an email that has no account yet, and replace the words in capitals. Run these one at a time. They make a second administrator.");
mono('$env:INITIAL_ADMIN_EMAIL = "YOUR-NEW-ADMIN-EMAIL"');
mono('$env:INITIAL_ADMIN_PASSWORD = "A-NEW-PASSWORD-OF-12-OR-MORE"');
mono("node --env-file=backend/.env.live backend/src/scripts/bootstrap-admin.js");
text("Sign in with the new account. Open Staff accounts and press New password beside the old administrator. Then close the terminal, so that it forgets the password.");

const { count } = doc.bufferedPageRange();
for (let index = 0; index < count; index += 1) {
  doc.switchToPage(index);
  doc.page.margins.bottom = 0;
  doc.font("Helvetica").fontSize(8.5).fillColor(SOFT).text(`Private. Page ${index + 1} of ${count}`, 50, doc.page.height - 34, { width, align: "right" });
}
doc.end();
await new Promise((done) => file.on("finish", done));
console.log(`\nDone: ${output}\nOpen it with the password you just chose. If you forget it, run this command again.`);
