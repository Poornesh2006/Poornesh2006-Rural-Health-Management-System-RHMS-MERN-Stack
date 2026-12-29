/*
 * `npm run db:check` — confirms the database matches the code:
 *   1. every migration in ./migrations has run, and
 *   2. every index a model declares exists in the database.
 * A model index without a migration fails this check (see CLAUDE.md).
 */
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { declaredIndexes } from "../db/model-indexes.js";
import { pendingMigrations } from "../db/migrations-status.js";

mongoose.set("autoIndex", false);

const textSignature = (fields) => `text:${[...fields].sort().join(",")}`;

async function check() {
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
  const problems = [];

  const pending = await pendingMigrations();
  for (const name of pending) problems.push(`Migration not run: ${name}`);

  const existing = new Map();
  for (const { collection, key } of await declaredIndexes()) {
    if (!existing.has(collection)) {
      const indexes = await mongoose.connection.db.collection(collection).indexes().catch(() => []);
      // Text indexes are stored as { _fts, _ftsx } with the fields in "weights".
      existing.set(collection, new Set(indexes.map((index) => (index.key._fts ? textSignature(Object.keys(index.weights)) : JSON.stringify(index.key)))));
    }
    const isText = Object.values(key).includes("text");
    const signature = isText ? textSignature(Object.keys(key).filter((field) => key[field] === "text")) : JSON.stringify(key);
    if (!existing.get(collection).has(signature)) {
      problems.push(`Index missing on ${collection}: ${JSON.stringify(key)} (add a migration)`);
    }
  }

  if (problems.length) {
    console.error(problems.join("\n"));
    console.error(`\n${problems.length} problem(s). Run "npm run db:migrate", or write a migration for new indexes.`);
    process.exitCode = 1;
  } else {
    console.log("Database is up to date: all migrations have run and every model index exists.");
  }
}

check()
  .catch((error) => {
    console.error(`Database check failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
