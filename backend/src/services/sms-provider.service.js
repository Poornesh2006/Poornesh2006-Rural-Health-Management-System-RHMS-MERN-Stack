import { env } from "../config/env.js";
import { outbox, postJson, toE164India } from "./channels/outbox.js";

/*
 * SMS. Choose the provider with SMS_PROVIDER in .env (keys only in .env):
 *   mock      — default; messages go to the admin "Message preview", nothing is sent
 *   msg91     — MSG91_AUTH_KEY, MSG91_SENDER_ID, and the approved template ID saved on each
 *               SMS template in the Message Center (Indian DLT rules)
 *   twilio    — TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER
 *   fast2sms  — SMS_API_KEY (Indian provider; DLT-registered templates may be required)
 * Adding another provider = one more function in `providers` below.
 */

/** Twilio reports deliveries to this address when the webhook secret is set. */
const statusCallback = () => (env.messageWebhookSecret && env.appBaseUrl.startsWith("https") ? { StatusCallback: `${env.appBaseUrl}/api/v1/webhooks/messages/twilio/${env.messageWebhookSecret}` } : {});

const providers = {
  async mock({ phone, message, title }) {
    await outbox.add({ channel: "sms", provider: "preview", to: phone, title, body: message });
    return { providerMessageId: `mock-sms-${Date.now()}` };
  },

  async msg91({ phone, templateId, variables }) {
    if (!templateId) throw Object.assign(new Error("This message has no MSG91 template ID yet. Add it in Message Center → Templates."), { permanent: true });
    const data = await postJson("https://control.msg91.com/api/v5/flow", {
      headers: { authkey: env.msg91AuthKey },
      body: { template_id: templateId, sender: env.msg91SenderId || undefined, short_url: "0", recipients: [{ mobiles: phone.replace(/^\+/, ""), ...variables }] },
    });
    if (data.type === "error") throw new Error(`Provider error: ${data.message || "rejected"}`);
    return { providerMessageId: String(data.request_id || data.message || "") };
  },

  async twilio({ phone, message }) {
    const auth = Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString("base64");
    const data = await postJson(`https://api.twilio.com/2010-04-01/Accounts/${env.twilioAccountSid}/Messages.json`, {
      headers: { Authorization: `Basic ${auth}` },
      form: { To: phone, From: env.twilioPhoneNumber, Body: message, ...statusCallback() },
    });
    return { providerMessageId: data.sid || "" };
  },

  async fast2sms({ phone, message }) {
    const data = await postJson("https://www.fast2sms.com/dev/bulkV2", {
      headers: { authorization: env.smsApiKey },
      body: { route: "q", message, numbers: phone.replace(/^\+91/, ""), flash: 0 },
    });
    if (data.return === false) throw new Error(`Provider error: ${data.message || "rejected"}`);
    return { providerMessageId: String(data.request_id || "") };
  },
};

export const smsProviderService = {
  getStatus() {
    const configured =
      env.smsProvider === "mock" ||
      (env.smsProvider === "msg91" && Boolean(env.msg91AuthKey)) ||
      (env.smsProvider === "fast2sms" && Boolean(env.smsApiKey)) ||
      (env.smsProvider === "twilio" && Boolean(env.twilioAccountSid && env.twilioAuthToken && env.twilioPhoneNumber));
    return { channel: "sms", provider: env.smsProvider, configured, live: configured && env.smsProvider !== "mock" };
  },

  /** SMS is plain text and short: title + message, trimmed to a few SMS parts. */
  async send({ phone, message, title = "", templateId = "", variables = {} }) {
    const to = toE164India(phone);
    if (!to) {
      const error = new Error("Phone number is not a valid Indian mobile number");
      error.statusCode = 400;
      throw error;
    }
    if (!this.getStatus().configured) throw new Error(`SMS provider "${env.smsProvider}" is missing its keys in .env`);
    const text = `${title ? `${title}: ` : ""}${message}`.slice(0, 480);
    return providers[env.smsProvider]({ phone: to, message: text, title, templateId, variables });
  },
};
