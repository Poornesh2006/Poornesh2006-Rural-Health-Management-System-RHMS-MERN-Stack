import i18n from "../i18n";
import { clock } from "./time-slots";

/** "Obstetrics & Gynaecology" → "obstetrics_gynaecology" (key of its translation). */
const slug = (name = "") => name.toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, "");

/** A department or service in the reader's language. */
export const departmentName = (name) => i18n.t(`departmentNames.${slug(name)}`, { defaultValue: name });

/** "9:00 am – 1:00 pm, 4:00 pm – 6:00 pm": working hours without the breaks. */
export function openHours({ hours = "", breaks = [] }) {
  const [start, end] = hours.split("–");
  if (!end) return hours;
  const edges = [start, ...[...breaks].sort((a, b) => a.start.localeCompare(b.start)).flatMap((pause) => [pause.start, pause.end]), end];
  const spans = [];
  for (let i = 0; i < edges.length; i += 2) if (edges[i] < edges[i + 1]) spans.push(`${clock(edges[i])} – ${clock(edges[i + 1])}`);
  return spans.join(", ");
}
