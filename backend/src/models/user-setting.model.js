import mongoose from "mongoose";

/*
 * Display settings saved per account, so they follow the person to any
 * device: colour theme, reduced motion, the welcome screen after sign-in
 * and the compact sidebar. (Language is kept on notification_preferences.)
 */
export const THEME_MODES = ["light", "dark", "system"];

const userSettingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    theme: { type: String, enum: THEME_MODES, default: "system" },
    reduceMotion: { type: Boolean, default: false },
    showWelcome: { type: Boolean, default: true },
    sidebarCompact: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const UserSetting = mongoose.model("UserSetting", userSettingSchema, "user_settings");
