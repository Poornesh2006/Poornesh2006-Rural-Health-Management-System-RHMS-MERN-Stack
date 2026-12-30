import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { outbox, postJson } from "./channels/outbox.js";

/*
 * Email. Choose the provider with EMAIL_PROVIDER in .env (keys only in .env):
 *   preview  — default; nothing is sent, the message shows in the admin preview
 *   resend   — RESEND_API_KEY
 *   brevo    — BREVO_API_KEY
 *   sendgrid — SENDGRID_API_KEY
 *   smtp     — SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS
 * All need EMAIL_FROM, an address the provider has verified.
 * Adding another provider = one more function in `providers` below.
 */

let transport;
const smtp = () => {
  transport ||= nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
  });
  return transport;
};

const providers = {
  async preview({ to, subject, text }) {
    await outbox.add({ channel: "email", provider: "preview", to, title: subject, body: text });
    return { providerMessageId: "" };
  },

  async smtp({ to, fromName, subject, html, text, headers }) {
    const result = await smtp().sendMail({ from: { name: fromName, address: env.emailFrom }, replyTo: env.emailReplyTo || undefined, to, subject, html, text, headers });
    return { providerMessageId: result.messageId || "" };
  },

  async resend({ to, fromName, subject, html, text, headers }) {
    const data = await postJson("https://api.resend.com/emails", {
      headers: { Authorization: `Bearer ${env.resendApiKey}` },
      body: { from: `${fromName} <${env.emailFrom}>`, to: [to], reply_to: env.emailReplyTo || undefined, subject, html, text, headers },
    });
    return { providerMessageId: data.id || "" };
  },

  async brevo({ to, fromName, subject, html, text, headers }) {
    const data = await postJson("https://api.brevo.com/v3/smtp/email", {
      headers: { "api-key": env.brevoApiKey },
      body: {
        sender: { name: fromName, email: env.emailFrom },
        to: [{ email: to }],
        replyTo: env.emailReplyTo ? { email: env.emailReplyTo } : undefined,
        subject,
        htmlContent: html,
        textContent: text,
        headers: Object.keys(headers).length ? headers : undefined,
      },
    });
    return { providerMessageId: data.messageId || "" };
  },

  async sendgrid({ to, fromName, subject, html, text, headers }) {
    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.sendgridApiKey}` },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: to }] }],
        from: { email: env.emailFrom, name: fromName },
        reply_to: env.emailReplyTo ? { email: env.emailReplyTo } : undefined,
        subject,
        headers,
        content: [{ type: "text/plain", value: text }, { type: "text/html", value: html }],
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`Provider error: ${(await response.text()).slice(0, 200) || response.status}`);
    return { providerMessageId: response.headers.get("x-message-id") || "" };
  },
};

const hasKeys = {
  preview: () => true,
  smtp: () => Boolean(env.smtpHost),
  resend: () => Boolean(env.resendApiKey),
  brevo: () => Boolean(env.brevoApiKey),
  sendgrid: () => Boolean(env.sendgridApiKey),
};

export const emailProviderService = {
  getStatus() {
    const provider = env.emailProvider;
    const configured = hasKeys[provider]();
    const live = configured && provider !== "preview";
    return { channel: "email", provider, configured, live, previewMode: provider === "preview" };
  },

  async send({ to, subject, html, text, fromName = "", headers = {} }) {
    if (!this.getStatus().configured) throw new Error(`Email provider "${env.emailProvider}" is missing its keys in .env`);
    return providers[env.emailProvider]({ to, subject, html, text, headers, fromName: env.emailFromName || fromName || env.facilityName });
  },
};
