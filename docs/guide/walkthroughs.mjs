/*
 * Films the short walkthroughs with Playwright (start serve.mjs, then
 * capture.mjs first). The real app runs inside a drawn phone or laptop.
 *   FFMPEG=path/to/ffmpeg node docs/guide/walkthroughs.mjs [name ...]
 */
process.env.E2E_API_URL = "http://localhost:5055/api/v1";
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { API, HERE, MAIL, ROOT, SITE, VIDEO } from "./settings.mjs";

const { session, signInAs } = await import("../../frontend/e2e/helpers.js");
const FFMPEG = process.env.FFMPEG || "ffmpeg";
const OUT = join(ROOT, "docs", "walkthroughs");
mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const browser = await chromium.launch();
const mails = () => readdirSync(MAIL).sort().map((file) => JSON.parse(readFileSync(join(MAIL, file), "utf8")));
async function api(token, method, path, body) {
  const response = await fetch(API + path, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(`${path}: ${data.message}`);
  return data.data;
}
/** The patient who signed up while the pictures were taken. */
const kavitha = () => api("", "POST", "/auth/login", { email: "9840011223", password: "Lotus-Garden-22" });

async function film(name, { title, role, desktop = false, start = "/", note = "", steps }, story) {
  if (only.length && !only.includes(name)) return;
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: "en-IN", timezoneId: "Asia/Kolkata", serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.route("**/__stage", (route) => route.fulfill({ contentType: "text/html", body: readFileSync(join(HERE, "stage.html"), "utf8") }));
  for (const weight of ["400", "700"]) await page.route(`**/__font${weight}`, (route) => route.fulfill({ contentType: "font/woff2", body: readFileSync(join(ROOT, `node_modules/@fontsource/inter/files/inter-latin-${weight}-normal.woff2`)) }));
  if (role === "new-patient") {
    const { accessToken, refreshToken, user } = await kavitha();
    await page.addInitScript(([a, r, u]) => (localStorage.setItem("rhms-access-token", a), localStorage.setItem("rhms-refresh-token", r), localStorage.setItem("rhms-user", u)), [accessToken, refreshToken, JSON.stringify(user)]);
  } else await signInAs(page, role);
  await page.goto(`${SITE}/__stage`);
  await page.evaluate(([heading, wide, small, total]) => {
    document.body.className = wide ? "desktop" : "";
    document.getElementById("title").textContent = heading;
    document.getElementById("note").textContent = small;
    document.getElementById("clock").textContent = new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }).replace(/ .m/i, "");
    document.getElementById("dots").innerHTML = "<i></i>".repeat(total);
  }, [title, desktop, note, steps]);
  const app = page.frameLocator("#app");
  const open = (path) => page.evaluate((url) => { document.getElementById("app").src = url; }, path);
  await open(start);
  await app.locator("h1").first().waitFor();
  await wait(1800);

  // Every changed picture of the page, with its time.
  const folder = join(VIDEO, name);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const frames = [];
  const cdp = await context.newCDPSession(page);
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const file = `${String(frames.length).padStart(5, "0")}.jpg`;
    writeFileSync(join(folder, file), Buffer.from(data, "base64"));
    frames.push({ file, at: metadata.timestamp });
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080 });

  let step = 0;
  const stage = {
    page,
    app,
    open,
    say: async (text, pause = 900) => {
      step += 1;
      await page.evaluate(([words, number]) => {
        document.getElementById("caption").textContent = words;
        document.querySelectorAll("#dots i").forEach((dot, index) => dot.classList.toggle("on", index < number));
      }, [text, step]);
      await wait(pause);
    },
    point: async (target) => {
      await target.scrollIntoViewIfNeeded();
      const box = await target.boundingBox();
      await page.evaluate(([x, y]) => Object.assign(document.getElementById("hand").style, { left: `${x}px`, top: `${y}px` }), [box.x + box.width / 2, box.y + box.height / 2]);
      await wait(650);
    },
    tap: async (target, pause = 700) => {
      await stage.point(target);
      await page.evaluate(() => document.getElementById("hand").classList.add("press"));
      await wait(130);
      await target.click();
      await page.evaluate(() => document.getElementById("hand").classList.remove("press"));
      await wait(pause);
    },
    write: async (target, text) => {
      await stage.tap(target, 100);
      await target.fill("");
      await target.pressSequentially(text, { delay: 38 });
      await wait(250);
    },
    choose: async (target, option) => {
      await stage.point(target);
      await target.selectOption(option);
      await wait(500);
    },
    screen: (html) => page.evaluate((markup) => { document.getElementById("screen").innerHTML = markup; }, html),
    mail: (mail) => page.evaluate(({ subject, html }) => {
      const card = document.createElement("div");
      card.className = "mail";
      card.innerHTML = "<header>Email from Primary Health Centre, Kalguddapatti<b></b></header><iframe></iframe>";
      card.querySelector("b").textContent = subject;
      card.querySelector("iframe").srcdoc = html;
      document.body.classList.add("mailing");
      document.getElementById("over").replaceChildren(card);
    }, mail),
    newMail: async (count) => {
      for (let i = 0; i < 60 && mails().length <= count; i += 1) await wait(200);
      if (mails().length <= count) throw new Error("no email arrived");
      return mails().at(-1);
    },
  };
  try {
    await story(stage);
  } catch (error) {
    await page.screenshot({ path: join(VIDEO, `${name}-stopped.png`) });
    console.log(`${name} stopped: ${error.message.slice(0, 400)}`);
    await context.close();
    return;
  }
  await page.evaluate(() => document.body.append(document.createElement("i"))); // one last picture
  await wait(300);
  await cdp.send("Page.stopScreencast");
  const end = Date.now() / 1000;
  const list = frames.map((frame, index) => `file '${frame.file}'\nduration ${Math.max(0.01, (frames[index + 1]?.at ?? end) - frame.at).toFixed(3)}`).join("\n");
  writeFileSync(join(folder, "list.txt"), `${list}\nfile '${frames.at(-1).file}'\n`);
  await context.close();

  const mp4 = join(OUT, `${name}.mp4`);
  const run = (...args) => execFileSync(FFMPEG, ["-y", "-loglevel", "error", ...args], { cwd: folder });
  run("-f", "concat", "-safe", "0", "-i", "list.txt", "-vf", "fps=25,scale=1600:900:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-t", "29.5", "-movflags", "+faststart", mp4);
  run("-i", mp4, "-vf", "fps=8,scale=720:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", join(OUT, `${name}.gif`));
  run("-sseof", "-1.2", "-i", mp4, "-frames:v", "1", "-q:v", "3", join(folder, "poster.jpg"));
  const seconds = end - frames[0].at;
  console.log(`${name}: ${seconds.toFixed(1)} s, ${frames.length} pictures, mp4 ${Math.round(statSync(mp4).size / 1024)} KB, gif ${Math.round(statSync(join(OUT, `${name}.gif`)).size / 1024)} KB`);
}

await film("booking", { title: "Book a visit", role: "new-patient", start: "/my-appointments", steps: 5 }, async (s) => {
  await s.say("Open Visits and tap Book a visit.");
  await s.tap(s.app.getByRole("button", { name: /Book a visit/ }).first());
  const dialog = s.app.getByRole("dialog");
  await s.say("Choose your doctor.", 400);
  await s.choose(dialog.getByLabel("Doctor"), { label: await dialog.getByLabel("Doctor").locator("option", { hasText: "Priya" }).innerText() });
  await s.say("Pick a day and a free time.", 400);
  await s.tap(dialog.getByRole("group", { name: /day/i }).getByRole("button", { disabled: false }).nth(2), 900);
  await s.tap(dialog.getByRole("button", { name: /^\d+:\d+ [ap]m$/i }).nth(4));
  await s.say("Say why you are coming, then book.", 200);
  await s.write(dialog.getByLabel("Why are you coming?"), "Follow-up for fever");
  const count = mails().length;
  await s.tap(dialog.getByRole("button", { name: "Book this time" }), 1500);
  const mail = await s.newMail(count);
  await s.say("Done! A confirmation email arrives straight away.", 200);
  await s.mail(mail);
  await wait(3600);
});

await film("doctor-prescription", { title: "Doctor: prescribe and set the next visit", role: "doctor", desktop: true, start: "/doctors", steps: 6 }, async (s) => {
  await s.say("The patients who are waiting are listed on the right. Press Start.");
  await s.tap(s.app.getByRole("button", { name: /^Start with/ }).first(), 1200);
  await s.say("Write the complaint and the diagnosis.", 200);
  await s.write(s.app.getByLabel("Main complaint"), "Knee pain when walking");
  await s.write(s.app.getByLabel("Diagnosis"), "Knee osteoarthritis");
  await s.say("Add a medicine: name, how often and for how many days.", 200);
  await s.tap(s.app.getByRole("button", { name: "Add medicine" }), 300);
  await s.write(s.app.getByLabel("Medicine name"), "Paracetamol");
  await s.write(s.app.getByLabel("Days"), "7");
  await s.say("Finish the visit. The pharmacy sees the prescription at once.", 200);
  await s.tap(s.app.getByRole("button", { name: "Finish visit" }), 1600);
  await s.say("Now set the next visit date.", 200);
  await s.tap(s.app.getByRole("button", { name: "Set next visit" }), 700);
  const dialog = s.app.getByRole("dialog");
  await s.write(dialog.getByLabel("Reason").first(), "Check the knee again");
  await s.tap(dialog.getByRole("button", { name: "Schedule visit" }), 900);
  await s.say("The patient gets medicine and visit reminders automatically.", 2400);
});

await film("reminder", { title: "A reminder arrives", role: "new-patient", start: "/my-appointments", steps: 4, note: "The clock was moved forward to 6 PM on the day before the visit for this film." }, async (s) => {
  const { accessToken } = await session("admin");
  const patient = await kavitha();
  const visits = await api(patient.accessToken, "GET", "/me/appointments");
  const list = (Array.isArray(visits) ? visits : [...(visits.upcoming || []), ...(visits.items || [])]).filter((item) => /scheduled|confirmed/.test(item.status));
  const last = list.map((item) => String(item.date || item.appointmentDate).slice(0, 10)).sort().at(-1);
  const before = new Date(Date.parse(last) - 86400000).toISOString().slice(0, 10);
  await s.say("At 6 PM on the day before a visit, the app checks who needs a reminder.", 1800);
  const count = mails().length;
  // The app checks by itself every few seconds; try again if both happen at once.
  while ((await api(accessToken, "POST", "/reminders/run", { asOf: `${before}T18:01` })).busy) await wait(300);
  await s.say("The bell shows a new notification.", 1200);
  await s.tap(s.app.getByRole("button", { name: /notification/i }).first(), 2600);
  const mail = await s.newMail(count);
  await s.say("The same reminder comes by email, in English or Tamil.", 200);
  await s.mail(mail);
  await wait(3600);
  await s.say("Nothing is sent between 9 PM and 7 AM, and every email has a link to stop.", 3200);
});

await film("install", { title: "Install it on your phone", role: "patient", start: "/", steps: 5, note: "The phone's own menus are drawn for this film. The app is real." }, async (s) => {
  const icon = `<img src="/icons/icon-192.png" alt="">`;
  const place = (html) => s.screen(`<div style="position:absolute;inset:46px 0 0 0">${html}</div>`);
  const bar = `<div class="url"><span>rhms-village-clinic.onrender.com</span><b id="more">⋮</b></div>`;
  await s.page.evaluate(() => { document.getElementById("app").style.marginTop = "58px"; });
  await place(bar);
  await s.say("Open the site in Chrome on Android.", 1800);
  await s.tap(s.page.locator("#more"), 200);
  await place(`${bar}<div class="menu"><p>New tab</p><p>Bookmarks</p><p class="hot" id="add">Add to Home screen</p><p>Settings</p></div>`);
  await s.say("Tap the three dots, then Add to Home screen.", 1500);
  await s.tap(s.page.locator("#add"), 200);
  await place(`${bar}<div class="shade" style="top:-46px"></div><div class="ask"><b>Install app</b><div>${icon}<span>RHMS<br><small>rhms-village-clinic.onrender.com</small></span></div><nav><button id="yes">Install</button></nav></div>`);
  await s.say("Tap Install.", 1300);
  await s.tap(s.page.locator("#yes"), 300);
  await s.screen(`<div class="homescreen"><h2>9:41</h2><p>Wednesday, 30 December</p><div class="app" id="icon">${icon}RHMS</div></div>`);
  await s.say("RHMS now has its own icon, like any other app.", 1500);
  await s.tap(s.page.locator("#icon"), 100);
  await s.screen(`<div class="splash">${icon}</div>`);
  await s.page.evaluate(() => { document.getElementById("app").style.marginTop = "0"; });
  await wait(1100);
  await s.screen("");
  await s.say("It opens full screen, and still opens without internet.", 1200);
  await s.tap(s.app.getByRole("link", { name: "Health" }).last(), 2200);
});

await film("registration", { title: "Front desk: register a new patient", role: "receptionist", desktop: true, start: "/patients/register", steps: 5 }, async (s) => {
  await s.say("Open Register Patient and type the name.", 200);
  await s.write(s.app.getByLabel("First name").first(), "Thenmozhi");
  await s.write(s.app.getByLabel("Last name or initial").first(), "G");
  await s.say("Add the gender, date of birth, phone and village.", 200);
  await s.choose(s.app.getByLabel("Gender").first(), "female");
  await s.point(s.app.getByLabel("Date of birth").first());
  await s.app.getByLabel("Date of birth").first().fill("1984-06-18");
  await s.write(s.app.getByLabel("Phone").first(), "9755500146");
  await s.write(s.app.getByLabel("Village").first(), "Kalguddapatti");
  await s.say("Press Create patient record.", 200);
  await s.tap(s.app.getByRole("button", { name: "Create patient record" }), 2200);
  await s.say("The patient gets an ID number that never repeats, and a QR card.", 1800);
  await s.point(s.app.getByText(/RPHC-PAT-\d{4}-\d{6}/).first());
  await wait(1200);
  await s.say("From now on, one search or one scan opens the whole record.", 2600);
});

await film("admin-dashboard", { title: "Administrator: the clinic overview", role: "admin", desktop: true, start: "/", steps: 5 }, async (s) => {
  const roll = (target) => target.evaluate((node) => window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY - 100, behavior: "smooth" }));
  await s.app.getByText("Quick actions").first().waitFor();
  await s.say("The home page shows today: appointments, waiting patients and stock.", 2600);
  await s.open("/insights");
  await s.app.getByText("Visits per day").first().waitFor();
  await s.say("Clinic overview: visits, income and messages in charts.", 2400);
  await s.say("Change the period to see the trend.", 200);
  await s.tap(s.app.getByText("30 days").first(), 2000);
  await s.say("Scroll for more charts.", 200);
  await roll(s.app.locator("h2, h3").nth(4));
  await wait(1900);
  await roll(s.app.locator("h2, h3").last());
  await wait(2200);
  await s.say("Every number is counted from the database, never typed in.", 2600);
});

await film("message-center", { title: "Administrator: the Message Center", role: "admin", desktop: true, start: "/messages", steps: 5 }, async (s) => {
  await s.say("See every message sent, and which channels are connected.", 2200);
  await s.point(s.app.getByRole("heading", { name: "Messages", exact: true }));
  await s.say("Search, filter and open any message.", 900);
  await s.tap(s.app.getByRole("button", { name: "View" }).first(), 1900);
  await s.page.keyboard.press("Escape");
  await s.say("Change the wording, in English or Tamil, with a live preview.", 200);
  await s.tap(s.app.getByRole("tab", { name: "Message wording" }), 900);
  await s.tap(s.app.getByRole("button", { name: "Edit" }).nth(1), 2300);
  await s.tap(s.app.getByRole("dialog").getByRole("button", { name: "Cancel" }), 400);
  await s.say("Write an announcement for everyone, or for one village.", 200);
  await s.tap(s.app.getByRole("tab", { name: "Announcements" }), 500);
  await s.tap(s.app.getByRole("button", { name: "New announcement" }), 500);
  const dialog = s.app.getByRole("dialog");
  await s.write(dialog.getByLabel(/^Title\W*$/), "Free eye camp");
  await s.write(dialog.getByLabel(/^Message\W*$/), "This Sunday, 9 am to 1 pm, at PHC Kalguddapatti.");
  await s.tap(dialog.getByRole("button", { name: "Send now" }), 500);
  await s.tap(s.app.getByRole("button", { name: "Send now" }).last(), 600);
  await s.say("It is on its way to every patient.", 2400);
});
await browser.close();
