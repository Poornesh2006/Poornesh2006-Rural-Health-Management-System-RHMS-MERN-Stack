/*
 * New tables:
 *   doctor_profiles  — qualification, languages, experience per doctor
 *   user_settings    — theme, reduced motion, welcome screen, sidebar per account
 *   message_outbox   — previewed messages (no provider key), kept 30 days
 *   rate_limit_hits  — sign-in / booking limit counters, removed when the window ends
 */
const TABLES = {
  doctor_profiles: [
    [{ user: 1 }, { unique: true }],
    [{ deletedAt: 1 }, {}],
  ],
  user_settings: [[{ user: 1 }, { unique: true }]],
  message_outbox: [[{ createdAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 }]],
  rate_limit_hits: [
    [{ key: 1, windowStart: 1 }, { unique: true }],
    [{ expiresAt: 1 }, { expireAfterSeconds: 0 }],
  ],
};

export const up = async (db) => {
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
  for (const [name, indexes] of Object.entries(TABLES)) {
    if (!existing.has(name)) await db.createCollection(name);
    for (const [key, options] of indexes) await db.collection(name).createIndex(key, options);
  }
};

export const down = async (db) => {
  for (const name of Object.keys(TABLES)) await db.collection(name).drop().catch(() => {});
};
