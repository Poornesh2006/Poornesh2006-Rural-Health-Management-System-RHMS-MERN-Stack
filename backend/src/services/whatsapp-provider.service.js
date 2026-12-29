import { env } from "../config/env.js";
import { outbox, postJson, toE164India } from "./channels/outbox.js";

/*
 * WhatsApp. Choose the provider with WHATSAPP_PROVIDER in .env (keys only in .env):
 *   mock    — default; messages go to the admin "Message preview"
 *   msg91   — MSG91_AUTH_KEY and MSG91_WHATSAPP_NUMBER; the approved template name is saved on
 *             each WhatsApp template in the Message Center
 *   twilio  — TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM (e.g. +14155238886)
 *   meta    — WhatsApp Cloud API: WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, and an approved
 *             template WHATSAPP_TEMPLATE_NAME whose body has one variable {{1}} (the reminder text).
 *             Meta only allows business-initiated messages through approved templates.
 */

/** MSG91 sends the variables of an approved template in order: body_1, body_2 … */
const msg91Components = (values) => Object.fromEntries(values.map((value, index) => [`body_${index + 1}`, { type: "text", value: String(value) }]));

const providers = {
  async mock({ phone, message, title }) {
    await outbox.add({ channel: "whatsapp", provider: "preview", to: phone, title, body: message });
    return { providerMessageId: `mock-wa-${Date.now()}` };
  },

  async msg91({ phone, message, language, templateId, orderedValues }) {
    const name = templateId || env.whatsappTemplateName;
    if (!name) throw Object.assign(new Error("This message has no WhatsApp template name yet. Add it in Message Center → Templates."), { permanent: true });
    const data = await postJson("https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/", {
      headers: { authkey: env.msg91AuthKey },
      body: {
        integrated_number: env.msg91WhatsappNumber,
        content_type: "template",
        payload: {
          messaging_product: "whatsapp",
          type: "template",
          template: {
            name,
            language: { code: language || "en", policy: "deterministic" },
            namespace: env.msg91WhatsappNamespace || null,
            to_and_components: [{ to: [phone.replace(/^\+/, "")], components: msg91Components(templateId ? orderedValues : [message.slice(0, 1000)]) }],
          },
        },
      },
    });
    if (data.hasError || data.status === "fail") throw new Error(`Provider error: ${data.errors || data.message || "rejected"}`);
    return { providerMessageId: String(data.request_id || "") };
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
      (provider === "msg91" && Boolean(env.msg91AuthKey && env.msg91WhatsappNumber)) ||
      (provider === "twilio" && Boolean(env.twilioAccountSid && env.twilioAuthToken && env.twilioWhatsappFrom)) ||
      (provider === "meta" && Boolean(env.whatsappToken && env.whatsappPhoneNumberId && env.whatsappTemplateName));
    return { channel: "whatsapp", provider, configured, live: configured && provider !== "mock" };
  },

  async send({ phone, message, title = "", language = "en", templateId = "", orderedValues = [] }) {
    const to = toE164India(phone);
    if (!to) {
      const error = new Error("Phone number is not a valid Indian mobile number");
      error.statusCode = 400;
      throw error;
    }
    if (!this.getStatus().configured) throw new Error(`WhatsApp provider "${env.whatsappProvider}" is missing its keys in .env`);
    const text = `${title ? `*${title}*\n` : ""}${message}`;
    return providers[env.whatsappProvider]({ phone: to, message: text, title, language, templateId, orderedValues });
  },
};
