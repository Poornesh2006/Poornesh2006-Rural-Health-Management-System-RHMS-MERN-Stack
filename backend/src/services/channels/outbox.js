/*
 * Message preview: the messages that preview providers (SMS, WhatsApp, email,
 * push without keys) would have sent. Saved in the message_outbox table so
 * admins can check them; contact details are masked before saving.
 */
import { MessageOutbox } from "../../models/message-outbox.model.js";
import { logger } from "../../config/logger.js";

/** "98765 00003" -> "••••••0003", "selvi@example.com" -> "s•••@example.com" */
export function maskAddress(value = "") {
  const text = String(value);
  if (text.includes("@")) {
    const [name, domain] = text.split("@");
    return `${name.slice(0, 1)}•••@${domain}`;
  }
  const digits = text.replace(/\D/g, "");
  return digits.length > 4 ? `••••••${digits.slice(-4)}` : "••••";
}

const toView = (row) => ({
  id: String(row._id),
  channel: row.channel,
  provider: row.provider,
  to: row.addressMasked,
  title: row.title,
  body: row.body,
  at: row.createdAt,
});

export const outbox = {
  /** Saves one previewed message. Never throws: a preview must not stop a reminder. */
  async add({ channel, provider, to, title = "", body = "" }) {
    try {
      await MessageOutbox.create({ channel, provider, addressMasked: maskAddress(to), title, body });
    } catch (error) {
      logger.warn({ message: error.message }, "Could not save message preview");
    }
  },
  async list(limit = 50) {
    const rows = await MessageOutbox.find().sort({ createdAt: -1 }).limit(limit).lean();
    return rows.map(toView);
  },
  async clear() {
    await MessageOutbox.deleteMany({});
  },
};

/** "9876500003" / "+91 98765 00003" -> "+919876500003" (Indian mobiles). */
export function toE164India(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (/^[6-9]\d{9}$/.test(digits)) return `+91${digits}`;
  if (/^91[6-9]\d{9}$/.test(digits)) return `+${digits}`;
  return null;
}

/** Small fetch wrapper for provider REST APIs: throws with the provider's message on failure. */
export async function postJson(url, { headers = {}, body, form } = {}) {
  const response = await fetch(url, {
    method: "POST",
    headers: form ? { "Content-Type": "application/x-www-form-urlencoded", ...headers } : { "Content-Type": "application/json", ...headers },
    body: form ? new URLSearchParams(form).toString() : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text.slice(0, 200) };
  }
  if (!response.ok) {
    const reason = data.message || data.error?.message || data.raw || `HTTP ${response.status}`;
    throw new Error(`Provider error: ${reason}`);
  }
  return data;
}
