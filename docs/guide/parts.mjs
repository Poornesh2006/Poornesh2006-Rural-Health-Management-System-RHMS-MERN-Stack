/* Building blocks of the guide: pages, pictures with markers, steps, callouts, films. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import QRCode from "qrcode";
import { icon, logo, scene } from "./art.mjs";
import { LIVE, SHOTS } from "./settings.mjs";

export const GUIDE = `${LIVE}/guide/`;
const shots = JSON.parse(readFileSync(join(SHOTS, "positions.json"), "utf8"));
export const used = new Map();
/** Parts of a computer screen worth showing larger: the page without its menu, or the open window. */
export const PAGE = [17.5, 8.5, 82.5, 91.5];
export const DIALOG = [19, 0, 62, 100];
export const CHAPTERS = [
  ["intro", "Introduction", "What RHMS is, and who it helps", "village", "teal"],
  ["features", "Key features at a glance", "Twenty-two things it can do", "book", "blue"],
  ["how", "How it works", "One visit, from booking to follow-up", "care", "amber"],
  ["users", "User guides", "Step by step for every role", "roles", "teal"],
  ["messages", "Automatic messages", "Email, SMS, WhatsApp and phone", "messages", "rose"],
  ["devices", "Works on every device", "Phone, tablet, computer, and as an app", "devices", "blue"],
  ["timeline", "Project timeline", "How it was built, from the git history", "timeline", "amber"],
  ["technology", "Technology and architecture", "The parts, in plain words", "technology", "blue"],
  ["security", "Security and privacy", "How patient details are protected", "shield", "teal"],
  ["results", "Results", "Speed scores, device checks, checklist", "results", "amber"],
  ["future", "Future ideas", "What could come next", "future", "violet"],
  ["faq", "Questions and troubleshooting", "Quick answers", "questions", "rose"],
  ["credits", "Contact and credits", "Who built it", "village", "teal"],
];

const list = [];
export const pages = list;
/** One A4 page. `chapter` is an id above; `id` is the link target. */
export function page(chapter, title, body, { id = "", lead = "", color, cls = "" } = {}) {
  const number = CHAPTERS.findIndex(([key]) => key === chapter);
  list.push({ chapter, id, title, body, lead, cls, number: number + 1, name: CHAPTERS[number]?.[1] || "", color: color || CHAPTERS[number]?.[4] || "teal" });
}
export const opener = (chapter) => {
  const [, , line, art] = CHAPTERS.find(([key]) => key === chapter);
  return `<div class="opener"><div><p class="line">${line}</p></div>${scene(art)}</div>`;
};

/** A picture of the app. Its markers are numbered from `from`. */
export function shot(name, { kind = "desktop", cap = "", from = 0, alt = "", zoom = null } = {}) {
  const info = shots[name];
  if (!info) throw new Error(`No picture called ${name}`);
  const [zx, zy, zw, zh] = zoom || [0, 0, 100, 100];
  const file = zoom ? `${name}-part` : name;
  used.set(file, { name, zoom });
  const width = Math.round((info.width * zw) / 100), height = Math.round((info.height * zh) / 100);
  const marks = from ? info.marks.map((box, index) => {
    if (!box) return "";
    // A little air around the control, then the position inside the cropped part.
    const x = ((box[0] - zx) / zw) * 100 - 0.6, y = ((box[1] - zy) / zh) * 100 - 0.6;
    const w = (box[2] / zw) * 100 + 1.2, h = (box[3] / zh) * 100 + 1.2;
    return `<i class="ring" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;width:${w.toFixed(2)}%;height:${h.toFixed(2)}%"></i><b class="pin" style="left:${Math.min(x + w, 97).toFixed(2)}%;top:${y.toFixed(2)}%"><span>${from + index}</span></b>`;
  }).join("") : "";
  return `<figure class="shot ${kind}"><div class="frame"><div class="glass"><img src="img/${file}.jpg" alt="${alt || cap || "Screen of the app"}" width="${width}" height="${height}" loading="lazy"></div><div class="marks">${marks}</div></div>${cap ? `<figcaption>${cap}</figcaption>` : ""}</figure>`;
}
export const phone = (name, options = {}) => shot(name, { kind: "phone", ...options });
export const tablet = (name, options = {}) => shot(name, { kind: "tablet", ...options });
export const row = (...items) => `<div class="row n${items.length}">${items.join("")}</div>`;
export const cols = (left, right, cls = "") => `<div class="cols ${cls}"><div>${left}</div><div>${right}</div></div>`;
export const steps = (items, from = 1) => `<ol class="steps" start="${from}">${items.map((text, index) => `<li><b>${from + index}</b><span>${text}</span></li>`).join("")}</ol>`;
export const bullets = (items) => `<ul class="ticks">${items.map((text) => `<li>${icon("check", 15)}<span>${text}</span></li>`).join("")}</ul>`;
const box = (kind, name, title) => (text) => `<aside class="note ${kind}">${icon(name, 22)}<div><b>${title}</b> ${text}</div></aside>`;
export const tip = box("tip", "bulb", "Tip.");
export const note = box("info", "info", "Good to know.");
export const important = box("warn", "alert", "Important.");
export const h3 = (text) => `<h3>${text}</h3>`;
export const p = (text) => `<p>${text}</p>`;
export const cards = (items, cls = "") => `<div class="cards ${cls}">${items.map(([name, title, text, color = "teal"]) => `<div class="card c-${color}"><span class="chip">${icon(name, 22)}</span><h4>${title}</h4><p>${text}</p></div>`).join("")}</div>`;
export const role = (name, who, color) => `<p class="role c-${color}">${icon(name, 17)} ${who}</p>`;

export const FILMS = [];
/** A film: plays on the web page; on paper a picture, a QR code and a link. */
export async function film(name, title, seconds) {
  const link = `${GUIDE}#film-${name}`;
  FILMS.push(name);
  const code = await QRCode.toString(link, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#0b4f4a", light: "#ffffff" } });
  return `<aside class="film" id="film-${name}"><div class="poster"><img src="films/${name}.jpg" alt="Still from the film: ${title}" loading="lazy"><span>${icon("play", 34)}</span></div><video controls playsinline preload="none" poster="films/${name}.jpg" src="films/${name}.mp4"></video><div class="scan"><p class="watch">Watch it</p><h4>${title}</h4><p>${seconds} seconds, no sound. <span class="paper">Scan the code, or open:</span></p><p class="paper"><a href="${link}">${link.replace("https://", "")}</a></p></div><a class="qr paper" href="${link}" aria-label="Open the film">${code}</a></aside>`;
}
export { icon, logo, scene };
