import mongoose from "mongoose";

/*
 * Versions of the installable app, shown on the download page.
 *  - android: a file to download; `versionCode` is the number Android compares
 *  - web:     the app installed from the browser, which updates by itself
 * The newest published row of each platform is the current one.
 */
const appReleaseSchema = new mongoose.Schema(
  {
    platform: { type: String, enum: ["android", "web"], required: true },
    version: { type: String, required: true, trim: true },
    versionCode: { type: Number, required: true, min: 1 },
    downloadUrl: { type: String, default: "", trim: true },
    fileSizeBytes: { type: Number, default: 0, min: 0 },
    releasedAt: { type: Date, required: true },
    notes: { type: String, default: "", trim: true },
    notesTa: { type: String, default: "", trim: true },
    published: { type: Boolean, default: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

appReleaseSchema.index({ platform: 1, versionCode: -1 }, { unique: true });

export const AppRelease = mongoose.model("AppRelease", appReleaseSchema, "app_releases");
