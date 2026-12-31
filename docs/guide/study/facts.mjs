/*
 * Collects the facts that the guide prints as tables, so nothing is typed by
 * hand: addresses, roles and real example answers (recorded by record.mjs from
 * the local copy), and the database collections (from docs/DATABASE.md).
 * Codes, tokens, passwords, emails and phone numbers are masked.
 *   node docs/guide/study/facts.mjs   ->   docs/guide/study/facts.json
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { HERE, ROOT, WORK } from "../settings.mjs";

const words = readFileSync(join(HERE, "study/api-words.txt"), "utf8").trim().split(/\r?\n/);
const routes = JSON.parse(readFileSync(join(WORK, "routes.json"), "utf8"));
if (words.length !== routes.length) throw new Error(`${words.length} descriptions for ${routes.length} addresses`);
const calls = readFileSync(join(WORK, "calls-keep.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line)).filter((call) => call.status < 300);

const SECRET = /^(?!displayToken|tokenNumber|tokenCode).*(token|password|secret|otp|authkey|p256dh|publicKey|hash)|^(code|auth)$/i;
const skip = new Set(["_id", "__v", "createdAt", "updatedAt", "deletedAt", "deletedBy", "createdBy", "updatedBy", "organizationRef", "facilityRef", "homeFacilityRef", "facilityId", "organizationId", "patientRef", "doctorRef", "success", "message", "qrCodeValue", "photoUrl", "avatarUrl", "dedupeKey"]);
const maskText = (text) => text
  .replace(/(?<=[a-z]) \d{6}\b/g, "") // the number of the recording run
  .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "(hidden)")
  .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "name@example.com")
  .replace(/\b([6-9]\d)\d{6}(\d\d)\b/g, "$1••••••$2");
function small(value, depth, keys) {
  if (typeof value === "string") {
    const text = maskText(value);
    return text.length > 46 ? `${text.slice(0, 44)}…` : text;
  }
  if (Array.isArray(value)) return value.length ? (depth ? [small(value[0], depth - 1, keys), ...(value.length > 1 ? ["…"] : [])] : ["…"]) : [];
  if (value && typeof value === "object") {
    if (!depth) return "{…}";
    const out = {};
    const entries = Object.entries(value).filter(([key, item]) => !skip.has(key) && item !== null && item !== "" && !(Array.isArray(item) && !item.length));
    for (const [key, item] of entries.slice(0, keys)) out[key] = SECRET.test(key) && typeof item !== "boolean" ? "(hidden)" : small(item, depth - 1, 3);
    return out;
  }
  return value;
}
const show = (value, limit) => {
  let text = JSON.stringify(value).replace(/"([A-Za-z_$][\w$]*)":/g, "$1: ").replace(/,(?=[\w"{[])/g, ", ").replaceAll('"…"', "…").replaceAll('"{…}"', "{…}").replaceAll('"(hidden)"', "(hidden)");
  if (text.length > limit) text = `${text.slice(0, limit - 1).replace(/[,:\s]+$/, "")}…`;
  return text;
};
const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };

const api = routes.map((route, index) => {
  const call = calls.find((item) => item.method === route.method && item.path === route.path);
  let send = "", back = "";
  if (call) {
    const body = parse(call.body);
    if (body && Object.keys(body).length) send = show(small(body, 2, 6), 190);
    const query = call.url.split("?")[1];
    if (query && !body) send = `?${maskText(decodeURIComponent(query)).slice(0, 90)}`;
    const answer = parse(call.answer);
    if (answer) {
      const data = answer.data;
      back = data === undefined || data === null || (typeof data === "object" && !Object.keys(data).length)
        ? show({ success: true, message: answer.message, ...(data === undefined ? {} : { data }) }, 150)
        : Array.isArray(data) ? show([small(data[0], 2, 5), ...(data.length > 1 ? ["…"] : [])], 190) : show(small(data, 2, 5), 190);
    } else if (/json/.test(call.type)) {
      // A long list was cut off when it was recorded: its first row is whole.
      const start = call.answer.search(/(?<=\[)\{/);
      let end = start, open = 0;
      do { if (call.answer[end] === "{") open += 1; if (call.answer[end] === "}") open -= 1; end += 1; } while (open && end < call.answer.length);
      const first = parse(call.answer.slice(start, end));
      if (!first) throw new Error(`No example for ${route.path}`);
      back = show([small(first, 2, 5), "…"], 190);
    } else back = `a file (${call.type.split(";")[0]})`;
  }
  const by = { "POST /webhooks/messages/:provider/:secret": ["{event: \"delivered\", \"message-id\": \"…\"}", "Received"], "GET /webhooks/messages/:provider/:secret": ["?hub.challenge=12345", "12345"], "POST /jobs/tick": ["header x-jobs-secret", "{jobs: {reminders: {at: \"…\", ok: true}, …}}"], "POST /me/doses/:doseId/taken": ["", "the dose, now with status \"taken\""], "POST /me/doses/:doseId/undo": ["", "the dose, back to \"pending\""] }[`${route.method} ${route.path}`];
  if (by) [send, back] = by;
  return { method: route.method, path: route.path, say: words[index], auth: route.auth, roles: route.roles, limit: route.limit, status: call?.status || 200, send, back, recorded: Boolean(call) };
});

const text = readFileSync(join(ROOT, "docs/DATABASE.md"), "utf8");
const tables = text.split(/^### /m).slice(1).map((part) => {
  const name = part.split("\n")[0].trim();
  const rows = part.split("\n").filter((line) => /^\| (?!Field|---)/.test(line)).map((line) => line.split(/(?<!\\)\|/).slice(1, -1).map((cell) => cell.trim()));
  return { name, model: part.match(/Model `(\w+)`/)?.[1], fields: rows.map(([field, type, required, , refers]) => [field, type, required === "yes", refers || ""]), indexes: [...part.matchAll(/^- `(.+?)`(.*)$/gm)].map((match) => match[1].replace(/["{}]/g, "") + (match[2].includes("unique") ? " (unique)" : "")) };
}).filter((table) => table.model);
writeFileSync(join(HERE, "study/facts.json"), JSON.stringify({ api, tables }, null, 0).replaceAll('{"method"', '\n{"method"').replaceAll('{"name"', '\n{"name"'));
console.log(api.length, "addresses,", api.filter((row) => row.recorded).length, "recorded;", tables.length, "collections,", tables.reduce((sum, table) => sum + table.fields.length, 0), "fields");
