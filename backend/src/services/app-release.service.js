import { z } from "zod";
import { AppRelease } from "../models/app-release.model.js";
import { auditService } from "./audit.service.js";

const text = z.string().trim().max(300).default("");
const releaseSchema = z
  .object({
    platform: z.enum(["android", "web"]),
    version: z.string().trim().regex(/^\d+(\.\d+){1,3}$/, "Write the version like 1.2.0"),
    versionCode: z.coerce.number().int("Use a whole number").min(1, "Use 1 or more"),
    // A file on this website ("/downloads/…") or a secure address elsewhere.
    downloadUrl: z.string().trim().max(300).regex(/^(\/(?!\/)\S*|https:\/\/\S+)?$/, "Use an address that starts with / or https://").default(""),
    fileSizeBytes: z.coerce.number().int().min(0, "Use 0 or more").default(0),
    releasedAt: z.coerce.date("Choose a date"),
    notes: text,
    notesTa: text,
    published: z.boolean().default(true),
  })
  .refine((value) => value.platform !== "android" || value.downloadUrl, { path: ["downloadUrl"], message: "Add the download link" });

const FIELDS = ["platform", "version", "versionCode", "downloadUrl", "fileSizeBytes", "releasedAt", "notes", "notesTa", "published"];
const toView = (row) => ({ id: String(row._id), ...Object.fromEntries(FIELDS.map((field) => [field, row[field]])) });

async function save(row, body, actor, action) {
  Object.assign(row, releaseSchema.parse(body || {}), { updatedBy: actor?.sub || null });
  try {
    await row.save();
  } catch (error) {
    if (error?.code !== 11000) throw error;
    throw Object.assign(new Error("This version number is already in the list. Use a higher one."), { statusCode: 409 });
  }
  await auditService.record({ actor, action, resourceType: "app_release", resourceId: `${row.platform} ${row.version}` });
  return toView(row);
}

export const appReleaseService = {
  /** Everyone: the current version of each kind, or null when there is none. */
  async latest() {
    const newest = (platform) => AppRelease.findOne({ platform, published: true }).sort({ versionCode: -1 }).lean();
    const [android, web] = await Promise.all([newest("android"), newest("web")]);
    return { android: android && toView(android), web: web && toView(web) };
  },
  async list() {
    return (await AppRelease.find().sort({ platform: 1, versionCode: -1 }).lean()).map(toView);
  },
  create: (body, actor) => save(new AppRelease(), body, actor, "app_release_added"),
  async update(id, body, actor) {
    const row = await AppRelease.findById(z.string().regex(/^[a-f\d]{24}$/i).parse(id));
    if (!row) throw Object.assign(new Error("This version was not found"), { statusCode: 404 });
    return save(row, { ...toView(row), ...body }, actor, "app_release_updated");
  },
};
