/* Building blocks of the study guide. A chapter is a list of blocks (strings of HTML); build.mjs lays them out on pages. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import QRCode from "qrcode";
import { icon, logo, scene } from "../art.mjs";
import { arrowDefs, line, node } from "../charts.mjs";
import { phone, row, shot, steps, tablet } from "../parts.mjs";
import { HERE, LIVE, ROOT } from "../settings.mjs";
import { flowSvg, FLOWS } from "./flows.mjs";

export const facts = JSON.parse(readFileSync(join(HERE, "study/facts.json"), "utf8"));
export const chapters = [];
/** id, title, one line about it, the drawing in its header, colour, blocks. */
export const chapter = (id, title, about, art, color, blocks) => chapters.push({ id, title, about, art, color, blocks: blocks.flat(3).filter(Boolean) });

export const esc = (text) => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
/** `code` and **bold** inside plain text. */
export const t = (text) => String(text).replace(/`([^`]+)`/g, (_, code) => `<code>${esc(code)}</code>`).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
export const h = (text, id = "") => `<h3 class="keep"${id ? ` id="${id}"` : ""}>${t(text)}</h3>`;
export const p = (text) => `<p>${t(text)}</p>`;
export const lead = (text) => `<p class="lead">${t(text)}</p>`;
export const list = (items) => `<ul class="ticks" data-split>${items.map((text) => `<li>${icon("check", 15)}<span>${t(text)}</span></li>`).join("")}</ul>`;
export const walk = (items, from = 1) => steps(items.map(t), from).replace("<ol", "<ol data-split");
const box = (kind, name, title) => (text) => `<aside class="note ${kind}">${icon(name, 22)}<div><b class="tag">${title}</b>${t(text)}</div></aside>`;
export const key = box("info", "key", "Key point");
export const remember = box("tip", "bulb", "Remember this");
export const honest = box("warn", "alert", "Be honest about this");
export const say = (text) => `<aside class="say">${icon("megaphone", 26)}<div><b class="tag">Say it out loud</b><p>${t(text)}</p></div></aside>`;
export const tamil = (items) => `<aside class="ta" lang="ta"><b class="tag">தமிழ் சுருக்கம் <small lang="en">Tamil summary</small></b><ul>${items.map((text) => `<li>${t(text)}</li>`).join("")}</ul></aside>`;
export const table = (head, rows, cls = "") => `<table class="tbl ${cls}" data-split><thead><tr>${head.map((cell) => `<th>${t(cell)}</th>`).join("")}</tr></thead><tbody>${rows.map((cells) => `<tr>${cells.map((cell) => `<td>${t(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
export const cards = (items, cls = "two") => `<div class="cards ${cls}">${items.map(([name, title, text, color = "teal"]) => `<div class="card c-${color}"><span class="chip">${icon(name, 20)}</span><h4>${t(title)}</h4><p>${t(text)}</p></div>`).join("")}</div>`;
export const big = (items) => `<div class="big">${items.map(([number, text]) => `<div><b>${number}</b><span>${t(text)}</span></div>`).join("")}</div>`;
/** Boxes joined by arrows, left to right: [icon, title, small text, colour]. */
export const chain = (items) => `<div class="path n${items.length}">${items.map(([name, title, text = "", color = "teal"]) => `<div class="c-${color}"><span class="round">${icon(name, 20)}</span><b>${t(title)}</b><small>${t(text)}</small></div>`).join("<i></i>")}</div>`;
export const figure = (svg, caption = "") => `<figure class="fig"><div class="scroll">${svg}</div>${caption ? `<figcaption>${t(caption)}</figcaption>` : ""}</figure>`;
export const flow = (name, caption = FLOWS[name].title) => figure(flowSvg(name), caption);

/**
 * Real code, copied from the project when the guide is built. `from` is text in
 * its first line, `count` how many lines; notes are [line or "3-5", explanation].
 */
export function code(file, from, count, notes = [], { skip = 0 } = {}) {
  const lines = readFileSync(join(ROOT, file), "utf8").split(/\r?\n/);
  const found = lines.findIndex((text) => text.includes(from));
  if (found < 0) throw new Error(`"${from}" is not in ${file}`);
  const start = found + skip;
  const part = lines.slice(start, start + count);
  const indent = Math.min(...part.filter((text) => text.trim()).map((text) => text.match(/^ */)[0].length));
  const paint = (text) => esc(text)
    .replace(/(\/\/.*|\/\*.*|^\s*\*.*)$/, "<i>$1</i>")
    .replace(/(^|[^\w$.<\/])(const|let|return|if|else|for|of|in|new|await|async|function|export|try|catch|throw|import|from|break|null|true|false)(?![\w$:])/g, "$1<b>$2</b>");
  const body = part.map((text, index) => `<span><u>${index + 1}</u>${paint(text.slice(indent)) || " "}</span>`).join("");
  return [
    `<figure class="code"><figcaption>${icon("file", 14)} ${file} <small>line ${start + 1}</small></figcaption><pre>${body}</pre></figure>`,
    notes.length ? `<ol class="lines" data-split>${notes.map(([at, text]) => `<li><b>${at}</b><span>${t(text)}</span></li>`).join("")}</ol>` : "",
  ];
}
export const terminal = (...lines) => `<figure class="code cmd"><pre>${lines.map((text) => `<span>${esc(text)}</span>`).join("")}</pre></figure>`;
/** Code written for this guide (queries), not copied from a file. */
export const sample = (title, text) => `<figure class="code"><figcaption>${title}</figcaption><pre>${text.trim().split("\n").map((part) => `<span>${esc(part) || " "}</span>`).join("")}</pre></figure>`;

export const FILMS = {
  registration: ["Registering a patient", 22, "The front desk types the details; the patient gets an ID and a QR card."],
  "doctor-prescription": ["The doctor adds a visit", 26, "Complaint, diagnosis, medicines and the next visit, saved together."],
  booking: ["A patient books a visit", 21, "Doctor, date and time, on a phone."],
  reminder: ["A reminder being sent", 20, "The visit reminder arrives, in the app and by email."],
  "admin-dashboard": ["The administrator's dashboard", 20, "Today's numbers, then charts for 30 days."],
  "message-center": ["The Message Center", 30, "Every message in one log, and an announcement."],
  install: ["Installing the app", 19, "Two taps from the website to the home screen."],
  "system-flow": ["Animated diagram: request to reminder", 41, "App, backend, database, reminder job, message queue, email."],
  "login-flow": ["Animated diagram: signing in", 32, "Password check, tokens, and the role check on every request."],
  "reminder-life": ["Animated diagram: one reminder", 36, "Planned, claimed, checked, sent, and tried again."],
  "offline-sync": ["Animated diagram: no internet", 28, "Kept on the device, sent when the internet is back."],
  "slot-clash": ["Animated diagram: one slot, two people", 28, "Why the same time can never be booked twice."],
};
export const VIDEOS = `${LIVE}/guide/videos/`;
/** A picture from the film with a QR code (paper) or the film itself (web page). */
export async function film(name) {
  const [title, seconds, text] = FILMS[name];
  const link = `${VIDEOS}#${name}`;
  const qr = await QRCode.toString(link, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#0b4f4a", light: "#ffffff" } });
  return `<aside class="film" data-film="${name}"><div class="poster"><img src="videos/films/${name}.jpg" alt="Still from the film: ${title}" loading="lazy"><span>${icon("play", 34)}</span></div><video controls playsinline preload="none" poster="videos/films/${name}.jpg" src="videos/films/${name}.mp4"></video><div class="scan"><p class="watch">Watch it</p><h4>${title}</h4><p>${text} ${seconds} seconds, no sound.</p><p class="paper"><a href="${link}">${link.replace("https://", "")}</a></p></div><a class="qr paper" href="${link}" aria-label="Open the film">${qr}</a></aside>`;
}
/** A feature or module: picture on one side, words on the other. */
export const beside = (picture, words, cls = "") => `<div class="beside ${cls}"><div>${picture}</div><div>${[words].flat(3).join("")}</div></div>`;

const ROLE_WORDS = { admin: "Admin", doctor: "Doctor", nurse: "Nurse", receptionist: "Reception", pharmacist: "Pharmacist", lab_technician: "Lab", health_worker: "VHN", patient: "Patient" };
const STAFF = 7;
export function who(route) {
  if (!route.auth) return route.path.startsWith("/webhooks") || route.path === "/jobs/tick" ? "Other servers, with a secret" : "Anyone, no sign-in";
  if (route.roles.length === STAFF + 1) return "Anyone signed in";
  if (route.roles.length === STAFF && !route.roles.includes("patient")) return "All staff";
  return route.roles.map((role) => ROLE_WORDS[role]).join(", ");
}
const breakable = (text) => esc(text).replace(/([/,{:])/g, "$1<wbr>");
/** Small cards for every address that starts with `prefix`. */
export const api = (prefix) => {
  const rows = facts.api.filter((route) => route.path === prefix || route.path.startsWith(`${prefix}/`));
  return `<div class="apis" data-split>${rows.map((route) => `<div class="api"><p class="top"><b class="m ${route.method}">${route.method}</b> <code>${breakable(route.path)}</code></p><p>${esc(route.say)}. <em>${who(route)}${route.limit ? ". Limited tries" : ""}</em></p>${route.send ? `<p class="io"><b>Send</b> <code>${esc(route.send)}</code></p>` : ""}<p class="io"><b>${route.status}</b> <code>${esc(route.back)}</code></p></div>`).join("")}</div>`;
};
export { arrowDefs, icon, line, logo, node, phone, row, scene, shot, tablet, LIVE, QRCode };
