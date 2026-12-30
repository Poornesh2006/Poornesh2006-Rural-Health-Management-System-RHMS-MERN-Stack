/*
 * Builds the guide from content.mjs:
 *   frontend/public/guide/   the web page, shown at /guide on the site
 *   docs/Project-Guide.pdf   the A4 guide
 * Reports any page whose content does not fit.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import "./content.mjs";
import { CHAPTERS, FILMS, logo, pages, used } from "./parts.mjs";
import { CLINIC, HERE, LIVE, LIVE_API, ROOT, SHOTS, VIDEO } from "./settings.mjs";

const { clinic, project } = JSON.parse(readFileSync(CLINIC, "utf8"));
const title = project.name;
const OUT = join(ROOT, "frontend/public/guide");
const PDF = join(ROOT, "docs/Project-Guide.pdf");
rmSync(OUT, { recursive: true, force: true, maxRetries: 3 }); // made again below, so no old picture stays
for (const folder of ["img", "films", "fonts"]) mkdirSync(join(OUT, folder), { recursive: true });
const COLOR = Object.fromEntries(CHAPTERS.map(([id, , , , color]) => [id, color]));
const FIRST = 3; // cover, contents, then the first chapter

const anchor = (index) => pages[index].id || (firstOf(pages[index].chapter) === index ? pages[index].chapter : `page-${index + FIRST}`);
const firstOf = (chapter) => pages.findIndex((page) => page.chapter === chapter);
const wrapCharts = (html) => html.replace(/<svg class="chart"[\s\S]*?<\/svg>/g, (svg) => `<div class="scroll">${svg}</div>`);
const section = (page, index) => {
  const start = firstOf(page.chapter) === index;
  const number = index + FIRST;
  return `<section class="page c-${page.color} ${start ? "start" : ""} ${page.cls}" id="${start ? page.chapter : anchor(index)}" data-page="${number}">
  <div class="head"><span>${logo(16)} RHMS Project Guide</span><a href="#contents">${page.number}. ${page.name}</a></div>
  <h2>${start ? `<span class="num">Chapter ${page.number}</span> ` : ""}${page.title}</h2>${page.lead ? `<p class="sublead">${page.lead}</p>` : ""}
  <div class="body">${wrapCharts(page.body)}</div>
  <div class="foot"><span>Village clinic, one app</span><b>${number}</b></div></section>`;
};
const contents = `<nav class="contents" id="contents" aria-label="Contents"><h2>Contents</h2><ol>${CHAPTERS.map(([id, title, line, , color], index) => {
  const rest = id === "users" ? pages.map((page, at) => [page, at]).filter(([page]) => page.chapter === id && page.id) : [];
  return `<li class="c-${color}"><a href="#${id}"><b>${index + 1}</b><span>${title}<small>${line}</small></span><em class="paper">${firstOf(id) + FIRST}</em></a>${rest.length ? `<div class="sub">${rest.map(([page, at]) => `<a href="#${page.id}"><span>${page.title}</span><em>${at + FIRST}</em></a>`).join("")}</div>` : ""}</li>`;
}).join("")}</ol></nav>`;
const cover = `<header class="cover"><div>${logo(76)}<h1><span>RHMS</span> ${title.replace(/^RHMS\s*–\s*/, "")}</h1><p class="tag">One app for a village clinic: bookings, prescriptions, reminders and family care, in English and Tamil.</p></div>
  <div class="hero"><div class="laptop"><div class="lid"><img src="img/insights.jpg" alt="The clinic overview on a laptop"></div><div class="base"></div></div><div class="handset"><img src="img/home-phone.jpg" alt="The patient's home page on a phone"></div></div>
  <div class="end paper"><b>Project Guide</b><br>${project.team.map((person) => person.name).join(", ")}<br>December 2026</div></header>`;
// The web cover keeps text and picture side by side; both share one wrapper.
const coverHtml = cover.replace('<header class="cover"><div>', '<header class="cover"><div class="inside"><div>').replace("</header>", "</div></header>");
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>RHMS Project Guide</title>
<meta name="description" content="How RHMS – Rural Primary Health and Visit History Management System works: features, step-by-step guides for each role, short films and the technology behind it.">
<link rel="canonical" href="${LIVE}/guide/"><link rel="icon" href="/icon.svg" type="image/svg+xml">
<meta property="og:title" content="RHMS Project Guide"><meta property="og:description" content="One app for a village clinic, explained step by step."><meta property="og:image" content="${LIVE}/guide/img/insights.jpg">
<meta name="theme-color" content="#0f766e"><link rel="stylesheet" href="guide.css">
</head>
<body>
<div class="bar">${logo(30)}<b>RHMS Guide</b><a class="home" href="/">Open the app</a><a href="#contents">Contents</a><a class="get" href="Project-Guide.pdf">PDF</a></div>
${coverHtml}
${contents}
<main>${pages.map(section).join("\n")}</main>
<footer class="end-note"><b data-clinic="name">${clinic.name}</b><span data-clinic="address">${clinic.address}</span><span data-clinic="contactPhone">${clinic.contactPhone || ""}</span></footer>
<script src="guide.js" defer></script>
</body>
</html>
`;

const pictures = new Map([...[...html.matchAll(/img\/([\w-]+)\.jpg/g)].map((match) => [match[1], { name: match[1] }]), ...used]);
for (const [file, { name, zoom }] of pictures) {
  let source = sharp(join(SHOTS, `${name}.jpg`));
  let { width, height } = await source.metadata();
  if (zoom) {
    const [left, top, w, h] = zoom;
    const area = { left: Math.round((width * left) / 100), top: Math.round((height * top) / 100), width: Math.round((width * w) / 100), height: Math.round((height * h) / 100) };
    area.width = Math.min(area.width, width - area.left);
    area.height = Math.min(area.height, height - area.top);
    source = source.extract(area);
    ({ width, height } = area);
  }
  const target = name.startsWith("mail") ? 900 : height > width ? 700 : 1600;
  await source.resize({ width: Math.min(target, width) }).jpeg({ quality: 82, mozjpeg: true }).toFile(join(OUT, "img", `${file}.jpg`));
}
await sharp(join(ROOT, "frontend/public/icons/icon-192.png")).toFile(join(OUT, "img/app-icon.png"));
for (const name of FILMS) {
  await sharp(join(VIDEO, name, "poster.jpg")).resize({ width: 1100 }).jpeg({ quality: 82 }).toFile(join(OUT, "films", `${name}.jpg`));
  copyFileSync(join(ROOT, "docs/walkthroughs", `${name}.mp4`), join(OUT, "films", `${name}.mp4`));
}
const fonts = join(ROOT, "node_modules/@fontsource");
for (const weight of [400, 600, 700]) copyFileSync(join(fonts, `inter/files/inter-latin-${weight}-normal.woff2`), join(OUT, `fonts/inter-${weight}.woff2`));
for (const weight of [400, 700]) copyFileSync(join(fonts, `noto-sans-tamil/files/noto-sans-tamil-tamil-${weight}-normal.woff2`), join(OUT, `fonts/tamil-${weight}.woff2`));
copyFileSync(join(HERE, "guide.css"), join(OUT, "guide.css"));
// The page shows the address saved in the app, so an edit under Settings appears here too.
writeFileSync(join(OUT, "guide.js"), `if (location.protocol.startsWith("http"))
  fetch("${LIVE_API}/public/clinic")
    .then((response) => response.json())
    .then(({ data }) => document.querySelectorAll("[data-clinic]").forEach((node) => { if (data.clinic[node.dataset.clinic] !== undefined) node.textContent = data.clinic[node.dataset.clinic]; }))
    .catch(() => {}); // offline: keep the address the page was made with
`);
writeFileSync(join(OUT, "index.html"), html);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
await page.emulateMedia({ media: "print" });
await page.goto(pathToFileURL(join(OUT, "index.html")).href);
await page.evaluate(() => Promise.all([...document.images].map((image) => { image.loading = "eager"; return image.decode().catch(() => { throw new Error(`Broken picture: ${image.src}`); }); })));
const report = await page.evaluate(() => {
  const out = [];
  /** Uses the free space on a page: larger pictures, then larger text, then more air. */
  const spareOf = (body) => body.getBoundingClientRect().bottom - Math.max(...[...body.children].filter((node) => !node.classList.contains("opener")).map((node) => node.getBoundingClientRect().bottom));
  const grow = (body, name, from, to, step, unit) => {
    for (let value = to; value >= from - 1e-6; value -= step) {
      body.style.setProperty(name, value.toFixed(3) + unit);
      if (spareOf(body) >= 14) return;
    }
  };
  for (const sheet of document.querySelectorAll(".page")) {
    const body = sheet.querySelector(".body"), box = body.getBoundingClientRect();
    if (!sheet.classList.contains("start")) body.style.setProperty("--top", `${[...sheet.querySelectorAll(":scope > h2, :scope > .sublead")].at(-1).getBoundingClientRect().bottom - sheet.getBoundingClientRect().top + 8}px`);
    grow(body, "--fit", 1, 1.6, 0.02, "");
    grow(body, "--size", 10.6, body.querySelector(".shot") ? 11.6 : 12.4, 0.1, "pt");
    grow(body, "--gap", 3, 7.5, 0.25, "mm");
    const area = body.getBoundingClientRect();
    const last = Math.max(...[...body.children].filter((node) => !node.classList.contains("opener")).map((node) => node.getBoundingClientRect().bottom));
    const wide = [...body.querySelectorAll("*")].filter((node) => node.getBoundingClientRect().right > area.right + 2 && !node.closest(".frame, .opener, svg, .osphone, .pic")).length;
    out.push({ page: sheet.dataset.page, title: sheet.querySelector("h2").textContent, spare: Math.round((area.bottom - last) / 3.78), wide });
  }
  const list = document.querySelector(".contents");
  out.push({ page: 2, title: "Contents", spare: Math.round((list.getBoundingClientRect().bottom - list.querySelector("ol").getBoundingClientRect().bottom) / 3.78), wide: 0 });
  const broken = [...document.querySelectorAll('a[href^="#"]')].filter((link) => !document.getElementById(link.getAttribute("href").slice(1))).map((link) => link.getAttribute("href"));
  return { out, broken };
});
for (const { page: number, title, spare, wide } of report.out) if (spare < 0 || wide || process.argv.includes("--all")) console.log(`page ${number} ${title}: ${spare} mm to spare${wide ? `, ${wide} too wide` : ""}`);
if (report.broken.length) console.log("links to nowhere:", report.broken.join(" "));
await page.pdf({ path: PDF, preferCSSPageSize: true, printBackground: true, outline: true, tagged: true });
await browser.close();
copyFileSync(PDF, join(OUT, "Project-Guide.pdf"));
console.log(`${pages.length + 2} pages, ${(statSync(PDF).size / 1048576).toFixed(1)} MB`);
