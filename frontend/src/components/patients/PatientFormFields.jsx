import { Input, Select } from "../ui/Input";
import { tr } from "../../i18n";

/*
 * The patient details fields, shared by "Register patient" and "Edit details",
 * with helpers to turn a patient record into form values and back.
 */

const TEXT_FIELDS = ["firstName", "lastName", "firstNameTa", "lastNameTa", "gender", "phone", "bloodGroup", "guardianName", "emergencyContact", "emergencyContactName", "emergencyContactRelation", "occupation", "insurance", "disability"];
const ADDRESS_FIELDS = ["village", "district", "state", "pinCode"];
const LIST_FIELDS = ["medicalHistory", "chronicDiseases", "allergies", "currentMedications"];
const VITAL_FIELDS = ["heightCm", "weightKg"];

export const EMPTY_PATIENT_FORM = {
  ...Object.fromEntries([...TEXT_FIELDS, "dateOfBirth", ...ADDRESS_FIELDS, ...LIST_FIELDS, ...VITAL_FIELDS].map((field) => [field, ""])),
  gender: "female",
  state: "Tamil Nadu",
};

const pick = (fields, read) => Object.fromEntries(fields.map((field) => [field, read(field)]));

/** Patient record -> form values. */
export function patientToForm(patient) {
  return {
    ...pick(TEXT_FIELDS, (field) => patient[field] || ""),
    dateOfBirth: patient.dateOfBirth ? String(patient.dateOfBirth).slice(0, 10) : "",
    ...pick(ADDRESS_FIELDS, (field) => patient.address?.[field] || ""),
    ...pick(LIST_FIELDS, (field) => (patient.medicalFlags?.[field] || []).join(", ")),
    ...pick(VITAL_FIELDS, (field) => patient.vitals?.[field] ?? ""),
  };
}

/** Splits on commas, but keeps recorded entries that contain a comma themselves in one piece. */
function parseList(text, recorded = []) {
  let rest = text;
  const kept = recorded.filter((item) => {
    if (!item.includes(",") || !rest.includes(item)) return false;
    rest = rest.replace(item, "");
    return true;
  });
  return [...kept, ...rest.split(",").map((item) => item.trim()).filter(Boolean)];
}

/** Form values -> API payload. Pass the `patient` being edited, if any. */
export function formToPayload(form, patient) {
  return {
    ...pick([...TEXT_FIELDS, "dateOfBirth"], (field) => form[field]),
    address: pick(ADDRESS_FIELDS, (field) => form[field]),
    medicalFlags: pick(LIST_FIELDS, (field) => parseList(form[field], patient?.medicalFlags?.[field])),
    // null clears a value that was recorded before.
    vitals: pick(VITAL_FIELDS, (field) => (form[field] === "" ? null : Number(form[field]))),
  };
}

/** `onCheck` runs when a field used to find similar patients loses focus (registration only). */
export function PatientFormFields({ form, onChange, onCheck, errors = {} }) {
  const field = (name) => ({
    error: errors[name],
    onChange: (event) => onChange(name, event.target.value),
    value: form[name],
  });

  return (
    <>
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Input label={tr("modulesPage.firstName")} {...field("firstName")} />
        <Input label={tr("modulesPage.lastName")} onBlur={onCheck} {...field("lastName")} />
        <Input label={tr("personName.firstNameTa")} lang="ta" {...field("firstNameTa")} />
        <Input label={tr("personName.lastNameTa")} lang="ta" {...field("lastNameTa")} />
        <Input label={tr("modulesPage.dateBirth")} onBlur={onCheck} type="date" {...field("dateOfBirth")} />
        <Select label={tr("modulesPage.gender")} {...field("gender")}>
          <option value="female">{tr("modulesPage.female")}</option>
          <option value="male">{tr("modulesPage.male")}</option>
          <option value="other">{tr("modulesPage.other")}</option>
        </Select>
        <Input label={tr("modulesPage.phone")} onBlur={onCheck} {...field("phone")} />
        <Input label={tr("modulesPage.bloodGroup")} {...field("bloodGroup")} />
        <Input label={tr("modulesPage.village")} onBlur={onCheck} {...field("village")} />
        <Input label={tr("modulesPage.district")} {...field("district")} />
        <Input label={tr("modulesPage.pinCode")} {...field("pinCode")} />
        <Input label={tr("modulesPage.guardian")} {...field("guardianName")} />
        <Input label={tr("modulesPage.emergencyContact")} {...field("emergencyContact")} />
        <Input label={tr("modulesPage.contactName")} {...field("emergencyContactName")} />
        <Input label={tr("modulesPage.contactRelation")} {...field("emergencyContactRelation")} />
        <Input label={tr("modulesPage.occupation")} {...field("occupation")} />
        <Input label={tr("modulesPage.insurance")} {...field("insurance")} />
        <Input label={tr("modulesPage.disability")} {...field("disability")} />
        <Input label={tr("modulesPage.heightCm")} step="any" type="number" {...field("heightCm")} />
        <Input label={tr("modulesPage.weightKg")} step="any" type="number" {...field("weightKg")} />
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {LIST_FIELDS.map((name) => (
          <Input hint={tr("modulesPage.commaSeparated")} key={name} label={tr(`modulesPage.${name}`)} {...field(name)} />
        ))}
      </section>
    </>
  );
}
