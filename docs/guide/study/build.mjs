/*
 * Builds the study guide from chapters-*.mjs and questions.mjs:
 *   frontend/public/guide/          the web page, at /guide on the site
 *   frontend/public/guide/videos/   the films, at /guide/videos
 *   docs/RHMS-Study-Guide.pdf       everything, A4
 *   docs/RHMS-Viva-QA.pdf           questions and answers only, A4
 * Reports broken pictures, links to nowhere and blocks too large for a page.
 */
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { used } from "../parts.mjs";
import { CLINIC, HERE, ROOT, SHOTS, VIDEO, WORK } from "../settings.mjs";
import "./chapters-1.mjs";
import "./chapters-2.mjs";
import "./chapters-3.mjs";
import { chapters, FILMS, film, LIVE, logo, scene } from "./kit.mjs";
import { groups, questionBlocks, rapidBlocks, total } from "./questions.mjs";

const OUT = join(ROOT, "frontend/public/guide");
const { project } = JSON.parse(readFileSync(CLINIC, "utf8"));
const NAME = "RHMS – Rural Primary Health and Visit History Management System";
for (const old of ["index.html", "study.css", "study.js", "guide.css", "guide.js", "img", "fonts", "films", "videos", "Project-Guide.pdf"]) rmSync(join(OUT, old), { recursive: true, force: true, maxRetries: 3 });
for (const folder of ["img", "fonts", "videos/films"]) mkdirSync(join(OUT, folder), { recursive: true });

const team = `<div class="team"><b>Project team</b>${project.team.map((person) => `<span>${person.registerNumber || person.regNo || person.id || ""} – ${person.name}</span>`).join("")}<span>${project.department}</span></div>`;
const mockups = `<div class="hero"><div class="laptop"><div class="lid"><img src="img/insights.jpg" alt="The clinic overview on a laptop"></div><div class="base"></div></div><div class="handset"><img src="img/home-phone.jpg" alt="The patient's home page on a phone"></div></div>`;
const cover = (kind, line, links = "") => `<header class="cover"><div class="inside"><div>${logo(70)}<h1><span>RHMS</span> ${NAME.replace(/^RHMS\s*–\s*/, "")}</h1><p class="tag">${kind}. ${line}</p>${links}</div>${mockups}${team}</div></header>`;
const contents = (list) => `<nav class="contents" id="contents" aria-label="Contents"><h2>Contents</h2><ol>${list.map((item, index) => `<li class="c-${item.color}"><a href="#${item.id}"><b>${item.number ?? index + 1}</b><span>${item.title}<small>${item.about}</small></span><em class="paper" data-page-of="${item.id}"></em></a></li>`).join("")}</ol></nav>`;
const head = (title, extra = "") => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>${extra}`;

/* ---------- the web page ---------- */
const webChapter = (item, index) => `<section class="chap c-${item.color}" id="${item.id}"><header><div><h2><span class="num">Chapter ${index + 1}</span>${item.title}</h2><p>${item.about}</p></div>${scene(item.art)}</header><div class="blocks">${item.id === "questions" ? `<div class="filter" hidden><input type="search" aria-label="Search the questions" placeholder="Search the questions"><button type="button" data-level="" aria-pressed="true">All</button><button type="button" data-level="Easy" aria-pressed="false">Easy</button><button type="button" data-level="Medium" aria-pressed="false">Medium</button><button type="button" data-level="Hard" aria-pressed="false">Hard</button><p role="status"></p></div>` : ""}${item.blocks.join("\n")}</div></section>`;
const web = `${head("RHMS Study Guide", `
<meta name="description" content="How RHMS works, from the first idea to the live site: features, code, database, API, reminders, security, and ${total} questions with answers.">
<link rel="canonical" href="${LIVE}/guide/"><link rel="icon" href="/icon.svg" type="image/svg+xml">
<meta property="og:title" content="RHMS Study Guide"><meta property="og:description" content="The whole project explained, with films and ${total} questions."><meta property="og:image" content="${LIVE}/guide/img/insights.jpg">
<meta name="theme-color" content="#0f766e"><link rel="stylesheet" href="study.css"><script src="study.js" defer></script>`)}</head>
<body>
<div class="bar">${logo(30)}<b>RHMS Study Guide</b><a class="home" href="/">Open the app</a><a href="videos/">Films</a><a href="#contents">Contents</a><a class="get" href="RHMS-Study-Guide.pdf">PDF</a></div>
${cover("Study guide", `The whole project explained in simple words, with films and ${total} questions and answers.`, `<p class="links"><a href="RHMS-Study-Guide.pdf">Download the PDF</a><a href="RHMS-Viva-QA.pdf">Questions only (PDF)</a><a href="videos/">Watch the films</a><a href="how-to/">How to use the app</a></p>`)}
<div class="layout"><nav class="side" aria-label="Chapters">${chapters.map((item, index) => `<a href="#${item.id}"><b>${index + 1}</b>${item.title}</a>`).join("")}</nav>
<main>${contents(chapters)}${chapters.map(webChapter).join("\n")}</main></div>
</body></html>`;

const filmCards = await Promise.all(Object.keys(FILMS).map(async (name) => (await film(name)).replace('<aside class="film"', `<aside class="film" id="${name}"`).replaceAll('"videos/films/', '"films/').replace("</div><a class=\"qr", `<p><a href="films/${name}.mp4" download>Save the film</a> · <a href="films/${name}.gif">As an animated picture (GIF)</a></p></div><a class="qr`)));
const videos = `${head("RHMS films", `
<meta name="description" content="Short films of RHMS: registration, a doctor's visit, a reminder, the dashboard, installing the app, and animated diagrams of how it works.">
<link rel="canonical" href="${LIVE}/guide/videos/"><link rel="icon" href="/icon.svg" type="image/svg+xml"><meta name="theme-color" content="#0f766e"><link rel="stylesheet" href="../study.css"><script src="../study.js" defer></script>`)}</head>
<body><div class="bar">${logo(30)}<b>RHMS films</b><a class="home" href="/">Open the app</a><a href="../">Study guide</a></div>
<div class="plainhead"><h1>Films and animated diagrams</h1><p>Each one is under a minute and has no sound. All names and numbers in them are invented.</p></div><main class="films">${filmCards.join("\n")}</main></body></html>`;

writeFileSync(join(OUT, "study.js"), `// Links printed in the first guide pointed to /guide/#film-name.
if (location.hash.startsWith("#film-") && !location.pathname.includes("/videos")) location.replace("videos/#" + location.hash.slice(6));
// Someone who scanned a QR code wants that film: start it (they have no sound).
const wanted = location.pathname.includes("/videos") && document.getElementById(location.hash.slice(1))?.querySelector("video");
if (wanted) { wanted.muted = true; wanted.play().catch(() => {}); }
// The chapter being read is marked in the side menu.
const links = new Map([...document.querySelectorAll(".side a")].map((link) => [link.hash.slice(1), link]));
if (links.size) {
  const seen = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    links.forEach((link) => link.classList.remove("now"));
    links.get(entry.target.id).classList.add("now");
  }), { rootMargin: "-20% 0px -75% 0px" });
  document.querySelectorAll(".chap").forEach((chapter) => seen.observe(chapter));
}
// Search and level buttons above the questions.
const filter = document.querySelector(".filter");
if (filter) {
  filter.hidden = false;
  let level = "";
  const questions = [...document.querySelectorAll(".qa")];
  const apply = () => {
    const words = filter.querySelector("input").value.toLowerCase().split(/\\s+/).filter(Boolean);
    let count = 0;
    for (const item of questions) {
      const text = item.textContent.toLowerCase();
      item.hidden = Boolean(level && item.dataset.level !== level) || !words.every((word) => text.includes(word));
      if (!item.hidden) count += 1;
    }
    filter.querySelector("[role=status]").textContent = count + " of " + questions.length + " questions";
  };
  filter.addEventListener("input", apply);
  filter.addEventListener("click", (event) => {
    if (!event.target.dataset || event.target.dataset.level === undefined) return;
    level = event.target.dataset.level;
    filter.querySelectorAll("button").forEach((button) => button.setAttribute("aria-pressed", String(button === event.target)));
    apply();
  });
  apply();
}
`);

/* ---------- pictures, films, fonts ---------- */
const everything = web + videos;
const pictures = new Map([...[...everything.matchAll(/img\/([\w-]+)\.jpg/g)].map((match) => [match[1], { name: match[1] }]), ...used]);
for (const [file, { name, zoom }] of pictures) {
  let source = sharp(join(SHOTS, `${name}.jpg`));
  let { width, height } = await source.metadata();
  if (zoom) {
    const area = { left: Math.round((width * zoom[0]) / 100), top: Math.round((height * zoom[1]) / 100), width: Math.round((width * zoom[2]) / 100), height: Math.round((height * zoom[3]) / 100) };
    area.width = Math.min(area.width, width - area.left);
    area.height = Math.min(area.height, height - area.top);
    source = source.extract(area);
    ({ width, height } = area);
  }
  await source.resize({ width: Math.min(height > width ? 620 : 1280, width) }).jpeg({ quality: 78, mozjpeg: true }).toFile(join(OUT, "img", `${file}.jpg`));
}
for (const name of Object.keys(FILMS)) {
  await sharp(join(VIDEO, name, "poster.jpg")).resize({ width: 960 }).jpeg({ quality: 80, mozjpeg: true }).toFile(join(OUT, "videos/films", `${name}.jpg`));
  for (const kind of ["mp4", "gif"]) copyFileSync(join(ROOT, "docs/walkthroughs", `${name}.${kind}`), join(OUT, "videos/films", `${name}.${kind}`));
}
const fonts = join(ROOT, "node_modules/@fontsource");
for (const weight of [400, 600, 700]) copyFileSync(join(fonts, `inter/files/inter-latin-${weight}-normal.woff2`), join(OUT, `fonts/inter-${weight}.woff2`));
for (const weight of [400, 700]) copyFileSync(join(fonts, `noto-sans-tamil/files/noto-sans-tamil-tamil-${weight}-normal.woff2`), join(OUT, `fonts/tamil-${weight}.woff2`));
writeFileSync(join(OUT, "study.css"), `${readFileSync(join(HERE, "guide.css"), "utf8")}\n${readFileSync(join(HERE, "study/study.css"), "utf8")}`);
writeFileSync(join(OUT, "index.html"), web);
writeFileSync(join(OUT, "videos/index.html"), videos);

/* ---------- paper ---------- */
const flat = (list) => list.map((item, index) => `<section class="raw c-${item.color} ${item.cls || ""}" data-id="${item.id}" data-number="${item.number ?? index + 1}" data-title="${item.title}"><div class="band"><p class="num">${item.label || `Chapter ${index + 1}`}</p><h2>${item.title}</h2><p>${item.about}</p>${scene(item.art)}</div>${item.blocks.join("\n")}</section>`).join("");
const paper = (title, front, list) => `${head(title, '<link rel="stylesheet" href="study.css">')}</head><body>${front}${contents(list)}<main>${flat(list)}</main></body></html>`;

/** Runs in the browser: moves the blocks of every chapter onto A4 pages. */
function layOut({ booklet, first }) {
  const problems = [];
  const make = (tag, cls, html = "") => Object.assign(document.createElement(tag), { className: cls, innerHTML: html });
  const main = document.querySelector("main");
  let number = first;
  /** Puts one chapter on pages; `air` is the space between blocks in mm. Returns the space left on the last page. */
  const place = (raw, air) => {
    const before = number;
    const color = [...raw.classList].filter((name) => name !== "raw").join(" ");
    const { id, title } = raw.dataset;
    const band = raw.querySelector(".band");
    band.remove();
    const blocks = [...raw.children];
    let sheet, body, start = true;
    const pages = [];
    const open = () => {
      sheet = make("section", `page ${color}${start ? " start" : ""}`, `<div class="head"><span>${booklet}</span><a href="#contents">${raw.dataset.number}. ${title}</a></div>`);
      for (const name of ["--gap", "--air"]) sheet.style.setProperty(name, `${air}mm`);
      if (start) { sheet.id = id; sheet.append(band); document.querySelectorAll(`[data-page-of="${id}"]`).forEach((cell) => { cell.textContent = number; }); }
      body = make("div", "body");
      sheet.append(body, make("div", "foot", `<span>${booklet.replace(/<svg[\s\S]*<\/svg>/, "").trim()}</span><b>${number}</b>`));
      main.append(sheet);
      pages.push(body);
      number += 1;
      start = false;
    };
    const room = () => sheet.getBoundingClientRect().bottom - 15.5 * 3.7795;
    const fits = () => body.lastElementChild.getBoundingClientRect().bottom <= room();
    const heading = (node) => node?.classList?.contains("keep");
    /** Starts a new page and takes a heading at the bottom of the old one along. */
    const turn = () => {
      const tail = [];
      while (heading(body.lastElementChild)) { tail.unshift(body.lastElementChild); body.lastElementChild.remove(); }
      open();
      body.append(...tail);
    };
    open();
    for (const block of blocks) {
      body.append(block);
      if (fits()) continue;
      if (!block.hasAttribute("data-split")) {
        block.remove();
        turn();
        body.append(block);
        if (!fits()) problems.push(`${title}: too tall for a page: ${block.className} ${block.textContent.trim().slice(0, 50)}`);
        continue;
      }
      block.remove();
      const holder = (node) => node.querySelector("tbody") || node;
      const items = [...holder(block).children];
      items.forEach((item) => item.remove());
      const shell = () => { const copy = block.cloneNode(true); body.append(copy); return holder(copy); };
      let target = shell();
      let fresh = body.children.length === 1;
      for (let index = 0; index < items.length; index += 1) {
        target.append(items[index]);
        if (fits()) continue;
        items[index].remove();
        // Not one or two lines alone at the bottom of a page.
        const few = target.children.length < (block.tagName === "TABLE" ? 2 : 1);
        if (few && !fresh) { [...target.children].forEach((item) => { item.remove(); }); target.closest("[data-split]").remove(); index = -1; }
        else if (!target.children.length) { problems.push(`${title}: one row is too tall`); target.append(items[index]); continue; }
        else index -= 1;
        turn();
        fresh = true;
        target = shell();
      }
    }
    raw.remove();
    const last = (room() - body.lastElementChild.getBoundingClientRect().bottom) / 3.7795;
    // A little more air on pages that are nearly full.
    pages.forEach((page, index) => {
      const spare = room() - page.lastElementChild.getBoundingClientRect().bottom + (page.closest(".page").getBoundingClientRect().bottom - sheet.getBoundingClientRect().bottom);
      const gaps = page.children.length - 1;
      if (index < pages.length - 1 && gaps > 0 && spare > 0) page.style.setProperty("--gap", `${Math.min(7, air + (spare / 3.7795 / gaps) * 0.92).toFixed(2)}mm`);
      const wide = [...page.querySelectorAll("*")].filter((node) => node.getBoundingClientRect().right > page.getBoundingClientRect().right + 2 && !node.closest(".frame, svg")).length;
      if (wide) problems.push(`${title}, page ${index + 1}: ${wide} parts are too wide`);
      page.dataset.spare = Math.round((spare / 3.7795));
    });
    return { last, pages, undo: () => { pages.forEach((page) => page.closest(".page").remove()); number = before; } };
  };
  for (const raw of [...document.querySelectorAll(".raw")]) {
    const copy = raw.cloneNode(true), count = problems.length;
    const loose = place(raw, 3.4);
    // Only a few lines on the last page: try again with less space between the blocks.
    if (loose.pages.length < 2 || loose.last < 195) continue;
    const backup = copy.cloneNode(true);
    loose.undo();
    problems.length = count;
    main.append(copy);
    const tight = place(copy, 1.9);
    if (tight.pages.length < loose.pages.length) continue;
    tight.undo();
    problems.length = count;
    main.append(backup);
    place(backup, 3.4);
  }
  for (const body of document.querySelectorAll(".page > .body")) {
    const over = body.lastElementChild.getBoundingClientRect().bottom - (body.closest(".page").getBoundingClientRect().bottom - 13 * 3.7795);
    if (over > 0) problems.push(`page ${body.closest(".page").querySelector(".foot b").textContent}: ${Math.round(over)} px run over the end`);
  }
  const broken = [...document.querySelectorAll('a[href^="#"]')].filter((link) => !document.getElementById(link.getAttribute("href").slice(1))).map((link) => link.getAttribute("href"));
  if (broken.length) problems.push(`links to nowhere: ${[...new Set(broken)].join(" ")}`);
  const list = document.querySelector(".contents ol").getBoundingClientRect().bottom - document.querySelector(".contents").getBoundingClientRect().bottom;
  if (list > -20) problems.push(`the contents page is ${Math.round(list + 20)} px too long`);
  const empty = [...document.querySelectorAll(".page > .body")].filter((page) => Number(page.dataset.spare) > 90 && page.closest(".page").nextElementSibling && !page.closest(".page").nextElementSibling.classList.contains("start")).map((page) => `${page.closest(".page").querySelector(".foot b").textContent} (${page.dataset.spare} mm)`);
  return { pages: number - 1, problems, empty };
}

const browser = await chromium.launch();
async function print(file, html, booklet) {
  const temporary = join(OUT, "paper.html"); // beside the pictures and fonts, removed below
  writeFileSync(temporary, html);
  const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
  await page.emulateMedia({ media: "print" });
  await page.goto(pathToFileURL(temporary).href);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.fonts].map((font) => font.load()));
    document.querySelectorAll("video").forEach((node) => node.remove());
    await Promise.all([...document.images].map((image) => { image.loading = "eager"; return image.decode().catch(() => { throw new Error(`Broken picture: ${image.src}`); }); }));
  });
  const report = await page.evaluate(layOut, { booklet, first: 3 });
  writeFileSync(join(WORK, "paper-laid-out.html"), await page.content());
  await page.pdf({ path: file, preferCSSPageSize: true, printBackground: true, outline: true, tagged: true });
  await page.close();
  rmSync(temporary);
  console.log(`${file.split(/[\\/]/).pop()}: ${report.pages} pages, ${(statSync(file).size / 1048576).toFixed(1)} MB`);
  report.problems.forEach((text) => console.log("  PROBLEM", text));
  if (report.empty.length) console.log("  much empty space on pages", report.empty.join(", "));
}
const logoLine = `${logo(16)} RHMS Study Guide`;
await print(join(ROOT, "docs/RHMS-Study-Guide.pdf"), paper("RHMS Study Guide", cover("Study guide", `Everything about the project, in simple words, with ${total} questions and answers`), chapters), logoLine);
if (!process.argv.includes("--quick")) {
  const list = [...groups.map((group, index) => ({ id: `q${index + 1}`, title: group.title, about: group.about, art: "questions", color: ["teal", "blue", "amber", "rose", "violet"][index % 5], label: `Part ${index + 1}`, blocks: questionBlocks(index) })), { id: "rapid", title: "Rapid fire", about: "Thirty questions, one line each", art: "timeline", color: "rose", label: `Part ${groups.length + 1}`, blocks: rapidBlocks() }];
  await print(join(ROOT, "docs/RHMS-Viva-QA.pdf"), paper("RHMS Viva Questions and Answers", cover("Viva questions and answers", `${total} questions, marked Easy, Medium or Hard, and a rapid-fire round`), list), `${logo(16)} RHMS Viva Q&amp;A`);
}
await browser.close();
if (!process.argv.includes("--quick")) for (const name of ["RHMS-Study-Guide.pdf", "RHMS-Viva-QA.pdf"]) copyFileSync(join(ROOT, "docs", name), join(OUT, name));
