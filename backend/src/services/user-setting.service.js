import { z } from "zod";
import { THEME_MODES, UserSetting } from "../models/user-setting.model.js";

const DEFAULTS = { theme: "system", reduceMotion: false, showWelcome: true, sidebarCompact: false };

const updateSchema = z
  .object({
    theme: z.enum(THEME_MODES).optional(),
    reduceMotion: z.boolean().optional(),
    showWelcome: z.boolean().optional(),
    sidebarCompact: z.boolean().optional(),
  })
  .strict();

const toView = (doc) => ({
  theme: doc?.theme || DEFAULTS.theme,
  reduceMotion: doc?.reduceMotion ?? DEFAULTS.reduceMotion,
  showWelcome: doc?.showWelcome ?? DEFAULTS.showWelcome,
  sidebarCompact: doc?.sidebarCompact ?? DEFAULTS.sidebarCompact,
});

export const userSettingService = {
  /** The person's display settings (defaults when never saved). */
  async get(userId) {
    return toView(await UserSetting.findOne({ user: userId }).lean());
  },

  /** Saves only the fields sent. */
  async update(userId, body) {
    const changes = updateSchema.parse(body || {});
    const doc = await UserSetting.findOneAndUpdate({ user: userId }, { $set: changes }, { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }).lean();
    return toView(doc);
  },
};
