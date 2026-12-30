/* `app_releases`: versions and download links of the installable app, with the first ones. */
import { FIRST_APP_RELEASES } from "../src/constants/app-releases.js";

export const up = async (db) => {
  await db.createCollection("app_releases");
  await db.collection("app_releases").createIndex({ platform: 1, versionCode: -1 }, { unique: true });
  const now = new Date();
  await db.collection("app_releases").insertMany(FIRST_APP_RELEASES.map((row) => ({ ...row, updatedBy: null, createdAt: now, updatedAt: now, __v: 0 })));
};

export const down = async (db) => {
  await db.collection("app_releases").drop();
};
