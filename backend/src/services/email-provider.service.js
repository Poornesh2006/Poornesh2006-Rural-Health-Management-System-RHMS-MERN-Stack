import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { outbox } from "./channels/outbox.js";

let transport;

function getTransport() {
  if (transport) {
    return transport;
  }

  // Preview mode never sends real email, even if SMTP is configured.
  transport = env.smtpHost && !env.emailPreviewMode
    ? nodemailer.createTransport({
        host: env.smtpHost,
        port: env.smtpPort,
        secure: env.smtpPort === 465,
        auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
      })
    : nodemailer.createTransport({
        jsonTransport: true,
      });

  return transport;
}

export const emailProviderService = {
  getStatus() {
    const previewMode = env.emailPreviewMode || !env.smtpHost;
    return { channel: "email", provider: previewMode ? "preview" : "smtp", configured: true, live: !previewMode, previewMode };
  },

  async send({ to, subject, html, text }) {
    const transporter = getTransport();
    const result = await transporter.sendMail({
      from: env.smtpFrom,
      to,
      subject,
      html,
      text,
    });

    logger.info({
      event: "notification.email.sent",
      previewMode: env.emailPreviewMode || !env.smtpHost,
      messageId: result.messageId,
      envelope: result.envelope,
    });

    if (env.emailPreviewMode || !env.smtpHost) {
      await outbox.add({ channel: "email", provider: "preview", to, title: subject, body: text });
    }

    return {
      providerMessageId: result.messageId || "",
      preview: result.message?.toString?.() || "",
    };
  },
};
