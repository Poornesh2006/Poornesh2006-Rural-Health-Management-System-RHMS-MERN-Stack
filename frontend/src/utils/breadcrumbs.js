import i18n from "../i18n";
import { screens } from "../config/navigation";

const byPath = new Map(Object.values(screens).map((screen) => [screen.to, screen.labelKey]));

// Friendly names for path segments that aren't screens (e.g. record IDs).
const DETAIL_LABELS = {
  "/patients/": "navigation.patientDetails",
};

function prettify(segment) {
  return segment
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * Builds breadcrumbs from a path. Labels come from the navigation config
 * (translated when `t` is passed); record IDs become e.g. "Patient details".
 */
export function getBreadcrumbs(pathname, t = (key, options) => i18n.t(key, options)) {
  const translate = (key, fallback) => (t ? t(key, { defaultValue: fallback }) : fallback);
  const crumbs = [{ label: translate("navigation.dashboard", "Dashboard"), to: "/" }];
  const segments = pathname.split("/").filter(Boolean);

  let currentPath = "";
  segments.forEach((segment, index) => {
    const parentPath = currentPath;
    currentPath += `/${segment}`;
    const labelKey = byPath.get(currentPath);
    let label;

    if (labelKey) {
      label = translate(labelKey, prettify(segment));
    } else if (index > 0 && DETAIL_LABELS[`${parentPath}/`]) {
      label = translate(DETAIL_LABELS[`${parentPath}/`], "Patient details");
    } else if (/^[a-f0-9]{24}$/i.test(segment) || /\d{4,}/.test(segment)) {
      label = translate("navigation.details", "Details");
    } else {
      label = prettify(segment);
    }

    crumbs.push({ label, to: currentPath });
  });

  return crumbs;
}
