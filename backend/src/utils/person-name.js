/*
 * One way to write a person's name everywhere.
 *
 *   doctors  "Dr. K. Senthil Kumar"
 *   others   "K. Senthil Kumar"
 *
 * The database keeps the parts (title, firstName, lastName = initial or family
 * name) and, when known, the same name in Tamil script. `fullName` and
 * `fullNameTa` are built here and stored, so lists can search and sort them.
 */

const TITLE_TA = { "Dr.": "டாக்டர்" };
const graphemes = (word) => [...new Intl.Segmenter("ta", { granularity: "grapheme" }).segment(word)].map((item) => item.segment);
const words = (text) => String(text || "").trim().split(/[\s.]+/).filter(Boolean);

/** Fixes "poornesh" and "POORNESH"; leaves names such as "McDonald" as typed. */
function tidy(word) {
  const plain = word === word.toLowerCase() || (word.length > 2 && word === word.toUpperCase());
  return plain ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : word;
}

export const cleanNamePart = (text) => String(text || "").trim().split(/\s+/).filter(Boolean).map(tidy).join(" ");

/** "K" / "K C" / "Kumar" -> "K." / "K. C." / "K."; a short Tamil initial such as "இரா" is kept whole. */
function initialsOf(lastName) {
  return words(lastName)
    .map((word) => {
      const letters = graphemes(word);
      const initial = /^[\u0B80-\u0BFF]/.test(word) && letters.length <= 2 ? word : letters[0].toUpperCase();
      return `${initial}.`;
    })
    .join(" ");
}

export const formatName = ({ title = "", firstName = "", lastName = "" }) => [title, initialsOf(lastName), firstName].filter(Boolean).join(" ").trim();

export const formatTamilName = ({ title = "", firstNameTa = "", lastNameTa = "" }) =>
  firstNameTa ? [TITLE_TA[title] || "", initialsOf(lastNameTa), firstNameTa].filter(Boolean).join(" ").trim() : "";

/** Gives an app login the same name as the patient's record. */
export function copyName(user, patient) {
  for (const field of ["firstName", "lastName", "fullName", "firstNameTa", "lastNameTa", "fullNameTa"]) user[field] = patient[field] || "";
  user.gender = patient.gender || "";
  return user;
}

/** Splits a name written as one text: "Dr. Priya Natarajan", "R. Senthil Kumar", "Lakshmi K C". */
export function splitName(fullName) {
  const [, prefix = "", rest = ""] = /^(dr\.?\s+)?(.*)$/i.exec(String(fullName || "").trim()) || [];
  const parts = rest.split(/\s+/).filter(Boolean);
  const initials = [];
  const isInitial = (part) => /^\p{L}\.?$/u.test(part);
  while (parts.length > 1 && isInitial(parts[0])) initials.push(parts.shift().replace(".", ""));
  if (!initials.length) while (parts.length > 1 && isInitial(parts.at(-1))) initials.unshift(parts.pop().replace(".", ""));
  const lastName = initials.length ? initials.join(" ") : parts.length > 1 ? parts.pop() : "";
  return { title: prefix ? "Dr." : "", firstName: parts.join(" "), lastName };
}

/** What Tamil readers see: "Dr. K. Senthil Kumar / டாக்டர் க. செந்தில் குமார்". */
export const bothScripts = (name, nameTa) => (nameTa ? `${name} / ${nameTa}` : name);
