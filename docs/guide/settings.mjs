/* Shared by the scripts that photograph and film the app for the project guide. */
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, "..", "..");
export const WORK = join(HERE, ".work");
export const MAIL = join(WORK, "mail");
export const SHOTS = join(WORK, "shots");
export const VIDEO = join(WORK, "video");
for (const folder of [MAIL, SHOTS, VIDEO]) mkdirSync(folder, { recursive: true });

export const SITE = "http://localhost:4173";
export const API = "http://localhost:5055/api/v1";
export const LIVE = "https://rhms-village-clinic.onrender.com";
/** The clinic's name, address and the project team, as the app gave them when the pictures were taken. */
export const CLINIC = join(WORK, "clinic.json");
export const LIVE_API = "https://rhms-village-clinic-api.onrender.com/api/v1";
export const DATABASE = "mongodb://localhost:27017/rhms_guide";
