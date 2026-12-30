import { currentLocale } from "../i18n";

/** Only addresses on this site or secure ones become links. */
export const fileUrl = (release) => (/^(\/(?!\/)|https:\/\/)/.test(release?.downloadUrl || "") ? release.downloadUrl : undefined);

/** 1843200 → "1.8 MB" */
export function formatFileSize(bytes) {
  if (!bytes) return "";
  const [value, unit] = bytes >= 1024 * 1024 ? [bytes / (1024 * 1024), "megabyte"] : [bytes / 1024, "kilobyte"];
  return new Intl.NumberFormat(currentLocale(), { style: "unit", unit, maximumFractionDigits: 1 }).format(value);
}

/** What changed, in the reader's language when it was written in it. */
export const releaseNotes = (release) => (document.documentElement.lang === "ta" && release?.notesTa) || release?.notes || "";
