/*
 * Test outbox: the last messages "sent" by mock / preview providers
 * (SMS, WhatsApp, email, push without keys). Kept in memory only, so admins
 * can see exactly what a patient would receive before a real provider is
 * plugged in. Cleared when the server restarts. Contact details are masked.
 */

const MAX_ITEMS = 100;
const items = [];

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

export const outbox = {
  add({ channel, provider, to, title = "", body = "" }) {
    items.unshift({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, channel, provider, to: maskAddress(to), title, body, at: new Date() });
    if (items.length > MAX_ITEMS) items.length = MAX_ITEMS;
  },
  list(limit = 50) {
    return items.slice(0, limit);
  },
  clear() {
    items.length = 0;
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
