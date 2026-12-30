import { cleanNamePart, formatName, formatTamilName } from "../../utils/person-name.js";

/**
 * Adds the parts of a person's name and keeps `fullName` / `fullNameTa` in
 * step with them on every save. `title` is only used by schemas that have it.
 */
export function personNamePlugin(schema) {
  const text = { type: String, default: "", trim: true };
  for (const field of ["firstName", "lastName", "firstNameTa", "lastNameTa", "fullNameTa"]) if (!schema.path(field)) schema.add({ [field]: text });

  schema.pre("validate", function buildFullName() {
    if (!this.firstName) return;
    this.firstName = cleanNamePart(this.firstName);
    this.lastName = cleanNamePart(this.lastName);
    this.fullName = formatName(this);
    this.fullNameTa = formatTamilName(this);
  });
}
