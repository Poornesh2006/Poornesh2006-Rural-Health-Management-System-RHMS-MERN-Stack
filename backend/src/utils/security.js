import crypto from "crypto";

export function createSha256Hash(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function createRandomToken() {
  return crypto.randomBytes(32).toString("hex");
}

/** Makes user text safe to use inside a RegExp (no special characters, length-capped). */
export function escapeRegex(value = "") {
  return String(value).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
