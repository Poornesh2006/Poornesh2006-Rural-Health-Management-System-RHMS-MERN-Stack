/*
 * `npm run db:docs` — rewrites the generated part of docs/DATABASE.md from the
 * Mongoose models: every collection, its fields (type, required, default,
 * allowed values, the collection it points to) and its indexes.
 *
 * Only the text between the two GENERATED markers is replaced, so the
 * hand-written overview above it is kept. No database connection needed.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { loadAllModels } from "../db/model-indexes.js";

const docPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../docs/DATABASE.md");
const START = "<!-- GENERATED:START (npm run db:docs) -->";
const END = "<!-- GENERATED:END -->";
const SKIP = new Set(["_id", "__v"]);

const cell = (value) => String(value).replaceAll("|", "\\|").replaceAll("\n", " ");

/** Human-readable type of one schema path, including what it refers to. */
function describe(schemaType) {
  const options = schemaType.options || {};
  const caster = schemaType.caster || schemaType.$embeddedSchemaType;
  const isArray = schemaType.instance === "Array";
  const inner = isArray ? caster : schemaType;
  const innerOptions = (isArray ? caster?.options : options) || {};
  let type = isArray && schemaType.schema ? "object" : inner?.instance || schemaType.instance;
  if (type === "ObjectId" || type === "ObjectID") type = "ObjectId";
  if (type === "Embedded") type = "object";
  const ref = innerOptions.ref || options.ref;
  return {
    type: `${type}${isArray ? "[]" : ""}`,
    ref: typeof ref === "string" ? ref : typeof ref === "function" ? "(dynamic)" : "",
    required: Boolean(options.required),
    enumValues: (innerOptions.enum && (Array.isArray(innerOptions.enum) ? innerOptions.enum : innerOptions.enum.values)) || [],
    defaultValue: options.default,
  };
}

function rows(schema, prefix = "") {
  const out = [];
  schema.eachPath((name, schemaType) => {
    if (SKIP.has(name)) return;
    const full = `${prefix}${name}`;
    const info = describe(schemaType);
    out.push({ name: full, ...info });
    // Arrays of sub-documents: list their fields as name[].field.
    if (schemaType.schema && schemaType.instance === "Array") out.push(...rows(schemaType.schema, `${full}[].`));
    else if (schemaType.schema) out.push(...rows(schemaType.schema, `${full}.`));
  });
  return out;
}

const formatDefault = (value) => {
  if (value === undefined) return "";
  if (typeof value === "function") return value.name === "now" || /Date\.now/.test(String(value)) ? "now" : "(computed)";
  if (value === null) return "null";
  if (Array.isArray(value)) return value.length ? JSON.stringify(value) : "[]";
  if (typeof value === "object") return "{…}";
  return JSON.stringify(value);
};

async function main() {
  const models = Object.values(await loadAllModels()).sort((a, b) => a.collection.collectionName.localeCompare(b.collection.collectionName));
  const lines = [START, "", `_${models.length} collections. Generated from \`backend/src/models\`; do not edit by hand._`, ""];

  // Index of collections, then the relations at a glance.
  lines.push("### Collections", "", "| Collection | Model | Soft delete | Points to |", "| --- | --- | --- | --- |");
  for (const model of models) {
    const refs = [...new Set(rows(model.schema).map((row) => row.ref).filter(Boolean))].sort();
    lines.push(`| [\`${model.collection.collectionName}\`](#${model.collection.collectionName.replace(/[^a-z0-9_-]/gi, "").toLowerCase()}) | ${model.modelName} | ${model.schema.path("deletedAt") ? "yes" : ""} | ${refs.join(", ")} |`);
  }
  lines.push("");

  for (const model of models) {
    const schema = model.schema;
    lines.push(`### ${model.collection.collectionName}`, "");
    lines.push(`Model \`${model.modelName}\`. Primary key \`_id\` (ObjectId).${schema.options.timestamps ? " Has `createdAt` / `updatedAt`." : ""}${schema.path("deletedAt") ? " Soft delete: `deletedAt`, `deletedBy`." : ""}`, "");
    lines.push("| Field | Type | Required | Default | Allowed values / refers to |", "| --- | --- | --- | --- | --- |");
    for (const row of rows(schema)) {
      if (schema.options.timestamps && (row.name === "createdAt" || row.name === "updatedAt")) continue;
      if (row.name === "deletedAt" || row.name === "deletedBy") continue;
      const extra = row.ref ? `→ ${row.ref}` : row.enumValues.length ? row.enumValues.map((value) => `\`${value}\``).join(", ") : "";
      lines.push(`| ${cell(row.name)} | ${row.type} | ${row.required ? "yes" : ""} | ${cell(formatDefault(row.defaultValue))} | ${cell(extra)} |`);
    }
    const indexes = schema.indexes();
    if (indexes.length) {
      lines.push("", "Indexes:", "");
      for (const [key, options] of indexes) {
        const flags = ["unique", "sparse"].filter((flag) => options[flag]);
        if (options.expireAfterSeconds !== undefined) flags.push(`expires after ${options.expireAfterSeconds}s`);
        if (options.partialFilterExpression) flags.push(`only where ${JSON.stringify(options.partialFilterExpression)}`);
        lines.push(`- \`${JSON.stringify(key)}\`${flags.length ? ` — ${flags.join(", ")}` : ""}`);
      }
    }
    lines.push("");
  }
  lines.push(END);

  const current = fs.existsSync(docPath) ? fs.readFileSync(docPath, "utf8") : `# Database\n\n${START}\n${END}\n`;
  const start = current.indexOf(START);
  const end = current.indexOf(END);
  if (start === -1 || end === -1) throw new Error(`docs/DATABASE.md is missing the ${START} / ${END} markers`);
  fs.writeFileSync(docPath, current.slice(0, start) + lines.join("\n") + current.slice(end + END.length));
  console.log(`Updated docs/DATABASE.md (${models.length} collections).`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
