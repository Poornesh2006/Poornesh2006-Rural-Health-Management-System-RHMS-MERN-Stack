/*
 * `npm run db:restore -w backend -- <file> --to <database address>`
 *
 * Puts a backup from Settings into a new, EMPTY database. It never writes over
 * data that exists. Without --to it only opens the file and counts what is in it.
 *
 *   --key-from <file>   reads BACKUP_ENCRYPTION_KEY from another .env file
 *                       (the key of the server that made the backup)
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { checkBackupFile, restoreBackupFile } from "../utils/backup-file.js";

async function run() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { to: { type: "string" }, "key-from": { type: "string" } } });
  // npm runs this inside backend/; paths are meant from the folder where the command was typed.
  const from = (file) => path.resolve(process.env.INIT_CWD || process.cwd(), file);
  if (positionals.length !== 1) throw new Error("Name one backup file.");
  const key = values["key-from"] ? dotenv.parse(readFileSync(from(values["key-from"]))).BACKUP_ENCRYPTION_KEY : env.backupEncryptionKey;
  if (!key) throw new Error("BACKUP_ENCRYPTION_KEY is missing.");
  const file = from(positionals[0]);
  const describe = ({ records, collections, exportedAt }) => `${records} records in ${collections} collections, saved on ${exportedAt.toISOString()}`;

  if (!values.to) return console.log(`The backup is complete: ${describe(await checkBackupFile(file, key))}.`);
  const connection = await mongoose.createConnection(values.to, { serverSelectionTimeoutMS: 15000 }).asPromise();
  try {
    console.log(`Restored into "${connection.db.databaseName}": ${describe(await restoreBackupFile(file, key, connection.db))}.`);
  } finally {
    await connection.close();
  }
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
