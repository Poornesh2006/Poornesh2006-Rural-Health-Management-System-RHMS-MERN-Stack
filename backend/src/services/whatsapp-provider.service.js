import { env } from "../config/env.js";
import { outbox, postJson, toE164India } from "./channels/outbox.js";

/*
 * WhatsApp. Choose the provider with WHATSAPP_PROVIDER in .env (keys only in .env):
 *   mock    — default; messages go to the admin "Message preview"
 *   twilio  — TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM (e.g. +14155238886)
 *   meta    — WhatsApp Cloud API: WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, and an approved
 *             template WHATSAPP_TEMPLATE_NAME whose body has one variable {{1}} (the reminder text).
 *             Meta only allows business-initiated messages through approved templates.
 */

const providers = {
  async mock({ phone, message, title }) {
    await outbox.add({ channel: "whatsapp", provider: "preview", to: phone, title, body: message });
    return { providerMessageId: `mock-wa-${Date.now()}` };
  },

  async twilio({ phone, message }) {
    const auth = Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString("base64");
    const data = await postJson(`https://api.twilio.com/2010-04-01/Accounts/${env.twilioAccountSid}/Messages.json`, {
      headers: { Authorization: `Basic ${auth}` },
      form: { To: `whatsapp:${phone}`, From: `whatsapp:${env.twilioWhatsappFrom}`, Body: message },
    });
    return { providerMessageId: data.sid || "" };
  },

  async meta({ phone, message, language }) {
    const data = await postJson(`https://graph.facebook.com/v20.0/${env.whatsappPhoneNumberId}/messages`, {
      headers: { Authorization: `Bearer ${env.whatsappToken}` },
      body: {
        messaging_product: "whatsapp",
        to: phone.replace(/^\+/, ""),
        type: "template",
        template: {
          name: env.whatsappTemplateName,
          // Non-English templates are registered under the language code ("ta", "hi" ...).
          language: { code: language && language !== "en" ? language : env.whatsappTemplateLanguage },
          components: [{ type: "body", parameters: [{ type: "text", text: message.slice(0, 1000) }] }],
        },
      },
    });
    return { providerMessageId: data.messages?.[0]?.id || "" };
  },
};

export const whatsappProviderService = {
  getStatus() {
    const provider = env.whatsappProvider;
    const configured =
      provider === "mock" ||
      (provider === "twilio" && Boolean(env.twilioAccountSid && env.twilioAuthToken && env.twilioWhatsappFrom)) ||
      (provider === "meta" && Boolean(env.whatsappToken && env.whatsappPhoneNumberId && env.whatsappTemplateName));
    return { channel: "whatsapp", provider, configured, live: configured && provider !== "mock" };
  },

  async send({ phone, message, title = "", language = "en" }) {
    const to = toE164India(phone);
    if (!to) {
      const error = new Error("Phone number is not a valid Indian mobile number");
      error.statusCode = 400;
      throw error;
    }
    if (!this.getStatus().configured) throw new Error(`WhatsApp provider "${env.whatsappProvider}" is missing its keys in .env`);
    const text = `${title ? `*${title}*\n` : ""}${message}`;
    return providers[env.whatsappProvider]({ phone: to, message: text, title, language });
  },
};
