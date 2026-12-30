/* Android app 1.0.1 replaces 1.0.0, which closed itself on opening. */
import { ANDROID_1_0_1 } from "../src/constants/app-releases.js";

export const up = async (db) => {
  const now = new Date();
  const { platform, versionCode, ...fields } = ANDROID_1_0_1;
  await db.collection("app_releases").updateOne({ platform, versionCode }, { $set: { ...fields, updatedAt: now }, $setOnInsert: { updatedBy: null, createdAt: now, __v: 0 } }, { upsert: true });
  await db.collection("app_releases").updateOne({ platform, versionCode: 1 }, { $set: { published: false, updatedAt: now } });
};

export const down = async (db) => {
  await db.collection("app_releases").deleteOne({ platform: "android", versionCode: ANDROID_1_0_1.versionCode });
  await db.collection("app_releases").updateOne({ platform: "android", versionCode: 1 }, { $set: { published: true } });
};
