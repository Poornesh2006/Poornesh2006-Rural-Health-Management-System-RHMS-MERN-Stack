import { Facility } from "../models/facility.model.js";
import { SystemSetting } from "../models/system-setting.model.js";

/** The clinic profile shown in the app, taken from the main facility record. */
async function clinicProfile() {
  const facility = await Facility.findOne({ activeStatus: { $ne: false } }).sort({ createdAt: 1 }).lean();
  const address = facility?.address || {};
  return {
    name: facility?.name || "",
    address: [address.line1, address.village, address.block, address.district, address.state, address.pinCode].filter(Boolean).join(", "),
    contactEmail: facility?.email || "",
    contactPhone: facility?.phone || "",
    workingHours: facility?.workingHours || "",
    logoUrl: facility?.branding?.logoUrl || "",
  };
}

const DEFAULT_SETTINGS = {
  departments: ["General OP", "Pharmacy", "Laboratory", "Vaccination"],
  tokenPrefixes: {
    general: "G",
    emergency: "E",
    vaccination: "V",
  },
  languageDefaults: {
    defaultLanguage: "en",
    supportedLanguages: ["en", "ta"],
    dateFormat: "en-IN",
  },
  notificationDefaults: {
    channels: ["in_app", "email"],
    reminderIntervalsHours: [24, 2],
  },
  offlinePolicy: {
    cacheDays: 7,
    allowDraftCapture: true,
  },
  backupSettings: {
    frequency: "weekly",
    retentionDays: 30,
  },
  securityPolicy: {
    passwordMinLength: 8,
    sessionTimeoutMinutes: 30,
    lockoutThreshold: 5,
  },
  accessibilityDefaults: {
    reducedMotion: false,
    highContrast: false,
    largeText: false,
  },
};

export const systemSettingService = {
  async getSettings() {
    const existing = await SystemSetting.findOne({ key: "system" }).lean();

    if (existing) {
      return existing.value;
    }

    // First use: start from the defaults plus the clinic's own details.
    const value = { ...DEFAULT_SETTINGS, phcProfile: await clinicProfile() };
    await SystemSetting.create({ key: "system", value });
    return value;
  },

  async updateSettings(payload, userId) {
    const current = await this.getSettings();
    const value = {
      ...current,
      ...payload,
    };

    const updated = await SystemSetting.findOneAndUpdate(
      { key: "system" },
      { key: "system", value, updatedBy: userId },
      { returnDocument: "after", upsert: true },
    ).lean();

    return updated.value;
  },
};
