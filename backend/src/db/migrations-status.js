/*
 * Lists migrations that exist in ./migrations but have not run yet.
 * The server calls this on start: in production it refuses to start with
 * pending migrations; in development it logs a warning.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

const migrationsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../migrations");

export async function pendingMigrations() {
  const files = fs.existsSync(migrationsDir) ? fs.readdirSync(migrationsDir).filter((name) => name.endsWith(".js")).sort() : [];
  const applied = await mongoose.connection.db.collection("changelog").find({}, { projection: { fileName: 1 } }).toArray();
  const done = new Set(applied.map((item) => item.fileName));
  return files.filter((name) => !done.has(name));
}
