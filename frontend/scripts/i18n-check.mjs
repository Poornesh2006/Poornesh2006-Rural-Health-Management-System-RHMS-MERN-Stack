/*
 * npm run i18n:check
 *
 * 1. Every language file (frontend src/i18n/locales and backend src/locales)
 *    has the same keys as English. Missing keys fall back to English at run
 *    time, so this is a to-do list for translators, not a crash.
 * 2. Lists English text written straight into JSX instead of t("..."), per
 *    file, most first. Pass --list to print every line, or a path fragment
 *    (e.g. pages/patient) to look at some files only.
 *
 * Exits with 1 when a language misses keys (handy in CI).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const frontendSrc = join(here, "..", "src");
const backendLocales = join(here, "..", "..", "backend", "src", "locales");
const args = process.argv.slice(2);
const listAll = args.includes("--list");
const filter = args.find((arg) => !arg.startsWith("--"));

const flatten = (object, prefix = "") =>
  Object.entries(object).flatMap(([key, value]) =>
    value && typeof value === "object" ? flatten(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  );

let missingTotal = 0;
function compareLocales(label, dir) {
  let files;
  try {
    files = readdirSync(dir).filter((name) => name.endsWith(".json"));
  } catch {
    return;
  }
  const keysOf = (name) => new Set(flatten(JSON.parse(readFileSync(join(dir, name), "utf8"))));
  const english = keysOf("en.json");
  for (const name of files.filter((file) => file !== "en.json")) {
    const keys = keysOf(name);
    const missing = [...english].filter((key) => !keys.has(key));
    const extra = [...keys].filter((key) => !english.has(key));
    missingTotal += missing.length;
    console.log(`${label} ${name}: ${english.size - missing.length}/${english.size} translated${extra.length ? `, ${extra.length} unused` : ""}`);
    for (const key of missing.slice(0, listAll ? Infinity : 15)) console.log(`   missing  ${key}`);
    if (!listAll && missing.length > 15) console.log(`   ... and ${missing.length - 15} more (--list)`);
    for (const key of extra.slice(0, 5)) console.log(`   unused   ${key}`);
  }
}

compareLocales("frontend", join(frontendSrc, "i18n", "locales"));
compareLocales("backend ", backendLocales);

// --- Hard-coded English in JSX -------------------------------------------
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : path.endsWith(".jsx") ? [path] : [];
  });

// Text between tags (">Save changes<") and user-facing string props.
const TEXT_NODE = />\s*([A-Za-z][^<>{}]*[A-Za-z.!?:)])\s*</g;
const STRING_PROP = /\b(label|placeholder|title|description|hint|aria-label|ariaLabel|confirmLabel|cancelLabel|message|emptyMessage)="([^"]*[A-Za-z]{2}[^"]*)"/g;
const IGNORE_LINE = /i18n-ignore|className=|console\./;

const report = [];
for (const file of walk(frontendSrc)) {
  const rel = relative(frontendSrc, file).split("\\").join("/");
  if (filter && !rel.includes(filter)) continue;
  const hits = [];
  readFileSync(file, "utf8")
    .split(/\r?\n/)
    .forEach((line, index) => {
      if (IGNORE_LINE.test(line) && !STRING_PROP.test(line)) return;
      for (const match of line.matchAll(TEXT_NODE)) hits.push({ line: index + 1, text: match[1].trim() });
      for (const match of line.matchAll(STRING_PROP)) hits.push({ line: index + 1, text: `${match[1]}="${match[2]}"` });
    });
  if (hits.length) report.push({ rel, hits });
}

report.sort((a, b) => b.hits.length - a.hits.length);
const total = report.reduce((sum, item) => sum + item.hits.length, 0);
console.log(`\nHard-coded text in JSX: ${total} in ${report.length} files${filter ? ` (matching "${filter}")` : ""}`);
for (const { rel, hits } of report) {
  console.log(`${String(hits.length).padStart(4)}  ${rel}`);
  if (listAll || filter) for (const hit of hits) console.log(`        ${hit.line}: ${hit.text}`);
}

process.exit(missingTotal ? 1 : 0);
