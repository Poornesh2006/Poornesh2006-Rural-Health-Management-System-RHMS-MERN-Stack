import { z } from "zod";
import { DEFAULT_LANGUAGE } from "../constants/languages.js";
import { ROLES } from "../constants/roles.js";
import { FamilyLink } from "../models/family-link.model.js";
import { Patient } from "../models/patient.model.js";
import { User } from "../models/user.model.js";
import { bothScripts } from "../utils/person-name.js";

/*
 * Names in Tamil script. Records keep a person's name as "Dr. K. Senthil Kumar";
 * Tamil readers see it with the Tamil spelling saved on that person's own row.
 */

const lookupSchema = z.object({ names: z.array(z.string().trim().min(1).max(160)).max(200) });

/** { "R. Selvi": "இரா. செல்வி" } for the names that have a Tamil spelling. */
async function tamilNames(names, { staffOnly = false, patientRefs = null } = {}) {
  const wanted = [...new Set(names.filter(Boolean))];
  if (!wanted.length) return {};
  const filter = { fullName: { $in: wanted }, fullNameTa: { $nin: ["", null] } };
  const [patients, users] = await Promise.all([
    staffOnly && !patientRefs?.length ? [] : Patient.find({ ...filter, ...(patientRefs ? { _id: { $in: patientRefs } } : {}) }, "fullName fullNameTa").lean(),
    User.find({ ...filter, role: { $ne: ROLES.PATIENT } }, "fullName fullNameTa").lean(),
  ]);
  return Object.fromEntries([...patients, ...users].map((row) => [row.fullName, row.fullNameTa]));
}

export const namesService = {
  /** Staff may look up anyone; patients only clinic staff, themselves and their family. */
  async lookup(body, actor) {
    const { names } = lookupSchema.parse(body || {});
    if (actor.role !== ROLES.PATIENT) return tamilNames(names);
    const members = await FamilyLink.find({ managerUser: actor.sub, status: "active" }, "memberPatient").lean();
    return tamilNames(names, { staffOnly: true, patientRefs: [actor.patientRef, ...members.map((link) => link.memberPatient)].filter(Boolean) });
  },

  /** One name as a reader of this language sees it. */
  async inLanguage(language, name) {
    if (!name || (language || DEFAULT_LANGUAGE) !== "ta") return name;
    return bothScripts(name, (await tamilNames([name]))[name]);
  },
};
