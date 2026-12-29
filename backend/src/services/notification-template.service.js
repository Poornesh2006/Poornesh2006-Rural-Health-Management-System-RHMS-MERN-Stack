import { z } from "zod";
import { MESSAGE_TEMPLATES, templateRows } from "../constants/message-templates.js";
import { NotificationTemplate } from "../models/notification-template.model.js";

/*
 * Message wording, stored in the notification_templates table and edited in
 * the Message Center. Variables are written {like_this}; the older {{form}}
 * still works.
 */

const clean = (value) => String(value ?? "").replace(/[<>]/g, "");
const PLACEHOLDER = /\{\{(\w+)\}\}|\{(\w+)\}/g;

export function fillTemplate(template = "", variables = {}) {
  return template.replace(PLACEHOLDER, (_match, a, b) => clean(variables[a || b]));
}

/** The variable names used in a text, in order. */
export const placeholdersIn = (template = "") => [...template.matchAll(PLACEHOLDER)].map((match) => match[1] || match[2]);

const editSchema = z.object({
  subject: z.string().trim().max(160, "Keep the subject under 160 characters").optional(),
  body: z.string().trim().min(3, "Write the message").max(2000, "Keep the message under 2000 characters").optional(),
  buttonLabel: z.string().trim().max(40, "Keep the button under 40 characters").optional(),
  providerTemplateId: z.string().trim().max(120).optional(),
  activeStatus: z.boolean().optional(),
});

function httpError(statusCode, message, field) {
  return Object.assign(new Error(message), { statusCode, ...(field ? { errors: [{ field, message }] } : {}) });
}

/** Variables every message may use, besides its own. */
const COMMON = ["clinic_name", "recipient_name", "link"];

export const notificationTemplateService = {
  /** The stored text in this language, else English. */
  async findByCode(templateCode, channel, language = "en") {
    const rows = await NotificationTemplate.find({ templateCode, channel, language: { $in: [language, "en"] }, activeStatus: true }).lean();
    return rows.find((row) => row.language === language) || rows[0] || null;
  },

  async render(templateCode, channel, variables = {}, language = "en") {
    const template = await this.findByCode(templateCode, channel, language);
    if (!template) return null;
    return {
      subject: fillTemplate(template.subject, variables),
      body: fillTemplate(template.body, variables),
      buttonLabel: template.buttonLabel || "",
      language: template.language,
      providerTemplateId: template.providerTemplateId || "",
      orderedValues: placeholdersIn(template.body).map((name) => clean(variables[name])),
    };
  },

  /** True when an admin switched this message off for a channel. */
  async isOff(templateCode, channel, language) {
    const row = await NotificationTemplate.findOne({ templateCode, channel, language }, "activeStatus").lean();
    return row?.activeStatus === false;
  },

  async list() {
    const rows = await NotificationTemplate.find().sort({ templateCode: 1, channel: 1, language: 1 }).lean();
    return rows.map((row) => ({
      id: String(row._id),
      templateCode: row.templateCode,
      channel: row.channel,
      language: row.language,
      category: row.category,
      subject: row.subject,
      body: row.body,
      buttonLabel: row.buttonLabel || "",
      providerTemplateId: row.providerTemplateId || "",
      variables: [...new Set([...(row.variables || []), ...COMMON])],
      activeStatus: row.activeStatus,
      version: row.version,
      updatedAt: row.updatedAt,
    }));
  },

  async update(id, body, actor) {
    const input = editSchema.parse(body || {});
    const template = await NotificationTemplate.findById(id);
    if (!template) throw httpError(404, "Template not found");
    const allowed = new Set([...(template.variables || []), ...COMMON]);
    for (const field of ["subject", "body"]) {
      const unknown = placeholdersIn(input[field] || "").find((name) => !allowed.has(name));
      if (unknown) throw httpError(400, `{${unknown}} is not available in this message`, field);
    }
    if (template.templateCode === "otp" && input.body && !placeholdersIn(input.body).includes("code")) {
      throw httpError(400, "This message must contain {code}", "body");
    }
    if (template.templateCode === "otp" && input.activeStatus === false) throw httpError(400, "Sign-in codes can't be switched off");
    Object.assign(template, input, { updatedBy: actor.sub, version: template.version + 1 });
    await template.save();
    return template.toObject();
  },

  /** Puts the original wording back (keeps the provider's template ID). */
  async restore(id, actor) {
    const template = await NotificationTemplate.findById(id);
    if (!template || !MESSAGE_TEMPLATES[template.templateCode]) throw httpError(404, "Template not found");
    const original = templateRows().find((row) => row.templateCode === template.templateCode && row.channel === template.channel && row.language === template.language);
    Object.assign(template, { subject: original.subject, body: original.body, buttonLabel: original.buttonLabel, activeStatus: true, updatedBy: actor.sub, version: template.version + 1 });
    await template.save();
    return template.toObject();
  },
};
