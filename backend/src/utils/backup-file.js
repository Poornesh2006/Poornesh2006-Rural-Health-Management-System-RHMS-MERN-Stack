/*
 * The backup file: the whole database, packed (gzip) and locked (AES-256-GCM).
 *
 *   "RHMSBKP2" | salt (16) | iv (12) | locked data … | tag (16)
 *
 * The key is made from BACKUP_ENCRYPTION_KEY and the salt. It is never written
 * to the file, so without BACKUP_ENCRYPTION_KEY nobody can read a backup. The
 * tag shows a wrong key and every change to the file.
 *
 * Inside is a row of parts: kind (1 byte) and a BSON document. BSON is
 * MongoDB's own form, so dates, IDs and files come back exactly as they were.
 * Everything is streamed: a large database does not have to fit in memory.
 */
import crypto from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { open, stat } from "node:fs/promises";
import { finished, pipeline } from "node:stream/promises";
import { createGunzip, createGzip } from "node:zlib";
import mongoose from "mongoose";

const { BSON } = mongoose.mongo;
const MAGIC = Buffer.from("RHMSBKP2");
const SALT = 16;
const IV = 12;
const TAG = 16;
const HEADER = MAGIC.length + SALT + IV;
const COLLECTION = 1;
const RECORD = 2;
const END = 3;

/** Copied without their rows: one-time codes and counters of tries are worthless later. */
const EMPTIED = new Set(["otp_codes", "rate_limit_hits", "changelog_lock"]);
/** Sign-ins are not copied. After a restore everybody signs in again with their password. */
const HIDDEN_FIELDS = { users: { refreshTokens: 0, activeSessions: 0, resetPasswordTokenHash: 0, resetPasswordExpiresAt: 0 } };

const makeKey = (secret, salt) => crypto.scryptSync(secret, salt, 32);
const part = (kind, bson) => Buffer.concat([Buffer.from([kind]), bson]);

async function* readDatabase(db, skip, counts) {
  const collections = (await db.listCollections({ type: "collection" }).toArray()).filter(({ name }) => !name.startsWith("system."));
  for (const { name, options = {} } of collections.sort((a, b) => a.name.localeCompare(b.name))) {
    const indexes = (await db.collection(name).listIndexes().toArray()).filter((index) => index.name !== "_id_");
    yield part(COLLECTION, BSON.serialize({ name, options, indexes }));
    counts.collections += 1;
    if (EMPTIED.has(name)) continue;
    const rows = db.collection(name).find(skip[name] || {}, { raw: true, projection: HIDDEN_FIELDS[name] });
    for await (const row of rows) {
      counts.records += 1;
      yield part(RECORD, row);
    }
  }
  yield part(END, BSON.serialize({ ...counts, exportedAt: new Date() }));
}

/** Saves the database to `file`. `skip` holds a filter for each collection that is not copied whole. */
export async function writeBackupFile(db, file, secret, skip = {}) {
  const salt = crypto.randomBytes(SALT);
  const iv = crypto.randomBytes(IV);
  const header = Buffer.concat([MAGIC, salt, iv]);
  const cipher = crypto.createCipheriv("aes-256-gcm", makeKey(secret, salt), iv, { authTagLength: TAG });
  cipher.setAAD(header);
  const counts = { collections: 0, records: 0 };
  // Only this program's user may read the file, and an existing file is never replaced.
  const output = createWriteStream(file, { flags: "wx", mode: 0o600 });
  output.write(header);
  await pipeline(readDatabase(db, skip, counts), createGzip(), cipher, output, { end: false });
  output.end(cipher.getAuthTag());
  await finished(output);
  return counts;
}

const unreadable = () => new Error("This backup cannot be opened: the key is wrong, or the file is damaged or incomplete.");

/** Unlocks the file and gives its parts one by one. The file is proven complete only at the end. */
async function* readParts(file, secret) {
  const { size } = await stat(file);
  if (size <= HEADER + TAG) throw unreadable();
  const header = Buffer.alloc(HEADER);
  const tag = Buffer.alloc(TAG);
  const handle = await open(file);
  try {
    await handle.read(header, 0, HEADER, 0);
    await handle.read(tag, 0, TAG, size - TAG);
  } finally {
    await handle.close();
  }
  if (!header.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("This is not an RHMS backup file, or it was made by an old version.");
  const salt = header.subarray(MAGIC.length, MAGIC.length + SALT);
  const decipher = crypto.createDecipheriv("aes-256-gcm", makeKey(secret, salt), header.subarray(MAGIC.length + SALT), { authTagLength: TAG });
  decipher.setAAD(header);
  decipher.setAuthTag(tag);
  const unpacked = createGunzip();
  const work = pipeline(createReadStream(file, { start: HEADER, end: size - TAG - 1 }), decipher, unpacked);
  work.catch(() => {}); // reported below
  let rest = Buffer.alloc(0);
  let ended = false;
  try {
    for await (const chunk of unpacked) {
      rest = rest.length ? Buffer.concat([rest, chunk]) : chunk;
      let at = 0;
      while (rest.length - at >= 5) {
        const length = rest.readInt32LE(at + 1);
        if (length < 5) throw unreadable();
        if (rest.length - at < length + 1) break;
        ended = rest[at] === END;
        yield { kind: rest[at], bson: rest.subarray(at + 1, at + 1 + length) };
        at += length + 1;
      }
      rest = rest.subarray(at);
    }
    await work;
  } catch (error) {
    // Errors of the database (while restoring) keep their own text.
    throw error?.name?.startsWith("Mongo") ? error : unreadable();
  }
  if (!ended || rest.length) throw unreadable();
}

/** Opens the whole file and counts it. Fails when the key is wrong or anything is missing. */
export async function checkBackupFile(file, secret) {
  const counts = { collections: 0, records: 0 };
  let last;
  for await (const { kind, bson } of readParts(file, secret)) {
    if (kind === COLLECTION) counts.collections += 1;
    if (kind === RECORD) counts.records += 1;
    if (kind === END) last = BSON.deserialize(bson);
  }
  if (last.collections !== counts.collections || last.records !== counts.records) throw unreadable();
  return { ...counts, exportedAt: last.exportedAt };
}

/** Puts a backup into an empty database, with its indexes and its list of migrations. */
export async function restoreBackupFile(file, secret, db) {
  // The whole file is checked before the first record is written.
  const expected = await checkBackupFile(file, secret);
  const existing = (await db.listCollections({}, { nameOnly: true }).toArray()).filter(({ name }) => !name.startsWith("system."));
  if (existing.length) throw new Error(`The database "${db.databaseName}" is not empty. A backup is only restored into a new, empty database.`);
  let collection;
  let indexes = [];
  let rows = [];
  let bytes = 0;
  let records = 0;
  const save = async () => {
    if (rows.length) records += (await collection.insertMany(rows, { ordered: true })).insertedCount;
    rows = [];
    bytes = 0;
  };
  const finish = async () => {
    await save();
    // MongoDB fills in `v` and `ns` itself.
    if (indexes.length) await collection.createIndexes(indexes.map(({ v, ns, ...index }) => index));
  };
  for await (const { kind, bson } of readParts(file, secret)) {
    if (kind === RECORD) {
      // `promoteValues: false` keeps the exact kind of every number.
      rows.push(BSON.deserialize(Buffer.from(bson), { promoteValues: false, bsonRegExp: true }));
      bytes += bson.length;
      if (rows.length >= 500 || bytes > 8 * 1024 * 1024) await save();
      continue;
    }
    await finish();
    indexes = [];
    if (kind === COLLECTION) {
      const info = BSON.deserialize(Buffer.from(bson));
      collection = await db.createCollection(info.name, info.options);
      indexes = info.indexes;
    }
  }
  if (records !== expected.records) throw new Error(`Only ${records} of ${expected.records} records were restored.`);
  return expected;
}
