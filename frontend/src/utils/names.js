import i18n from "../i18n";
import { api } from "../services/api";

/*
 * People's names for the reader. Records hold "Dr. K. Senthil Kumar"; people
 * using the app in Tamil see "Dr. K. Senthil Kumar / டாக்டர் க. செந்தில் குமார்".
 * The Tamil spellings come from the database: names on the screen are looked
 * up together, and the pages showing them draw again when the answer arrives.
 */

const known = new Map(); // English name -> Tamil name ("" = has none)
const waiting = new Set();
let timer = null;

const redraw = () => i18n.store.emit("added", "ta", "names"); // see `bindI18nStore` in i18n/index.js

async function lookUp() {
  timer = null;
  const names = [...waiting].slice(0, 200);
  names.forEach((name) => waiting.delete(name));
  if (waiting.size) timer = window.setTimeout(lookUp, 50);
  names.forEach((name) => known.set(name, "")); // ask once, even when offline
  try {
    const found = (await api.post("/names", { names })).data.data;
    Object.entries(found).forEach(([name, tamil]) => known.set(name, tamil));
    if (Object.keys(found).length) redraw();
  } catch {
    window.setTimeout(() => names.forEach((name) => known.get(name) === "" && known.delete(name)), 30000); // try again later
  }
}

/** Names that arrived with their Tamil spelling (e.g. the public doctors list). */
export function rememberNames(people) {
  for (const { name, nameTa } of people || []) if (name && nameTa) known.set(name, nameTa);
}

/** Forget everything at sign-out: the next person may not see the same names. */
export const forgetNames = () => known.clear();

/** A person's name as this reader sees it. */
export function n(name) {
  if (!name || i18n.language !== "ta") return name || "";
  if (!known.has(name)) {
    if (window.localStorage.getItem("rhms-access-token")) {
      waiting.add(name);
      timer = timer || window.setTimeout(lookUp, 30);
    }
    return name;
  }
  return known.get(name) ? `${name} / ${known.get(name)}` : name;
}

/** For greetings: the first name without title or initial. */
export function firstNameOf(person) {
  const first = person?.firstName || String(person?.fullName || "").replace(/^(Dr\.\s*)?((\p{L}|\p{L}\p{M}+)\.\s*)*/u, "");
  return i18n.language === "ta" && person?.firstNameTa ? `${first} / ${person.firstNameTa}` : first;
}

/** Two letters for a picture: "Dr. K. Senthil Kumar" -> "SK", "R. Selvi" -> "SR". */
export function initialsOf(name = "") {
  const words = String(name).split(" / ")[0].replace(/^Dr\.\s*/, "").split(/\s+/).filter(Boolean);
  const main = words.filter((word) => !word.endsWith("."));
  const [first = "?", second = words.find((word) => word.endsWith(".")) || ""] = main;
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
}
