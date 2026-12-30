import { useEffect, useState } from "react";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { getErrorMessage, useToast } from "../ui/Toast";
import { api } from "../../services/api";
import { tr } from "../../i18n";
import { formToPayload, PatientFormFields, patientToForm } from "./PatientFormFields";
import { n } from "../../utils/names";
import { useTranslation } from "react-i18next";

const ERROR_KEYS = { firstName: "firstNameInvalid", lastName: "lastNameInvalid", phone: "phoneInvalid" };

/** "address.village" -> village, "medicalFlags.allergies.0" -> allergies */
function errorsByField(error, form) {
  const errors = {};
  for (const item of error.response?.data?.errors || []) {
    const name = String(item.field || "").split(".").findLast((part) => part in form);
    if (name) errors[name] = tr(`patientsStaff.${ERROR_KEYS[name] || "valueInvalid"}`);
  }
  return errors;
}

/** Change a registered patient's details. Calls onSaved(patient) with the saved record. */
export function EditPatientDialog({ open, onClose, patient, onSaved }) {
  useTranslation(); // draws again when Tamil names arrive
  const toast = useToast();
  const [form, setForm] = useState(() => patientToForm(patient));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(patientToForm(patient));
  }, [open, patient]);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await api.patch(`/patients/${patient.patientId}`, formToPayload(form, patient));
      toast.success(tr("patientsStaff.detailsSaved"));
      onSaved(response.data.data);
      onClose();
    } catch (error) {
      const fieldErrors = errorsByField(error, form);
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) toast.error(getErrorMessage(error));
      // The field may be scrolled out of view: bring the first one with an error back.
      requestAnimationFrame(() => document.querySelector('#edit-patient-form [aria-invalid="true"]')?.focus());
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      footer={
        <>
          <Button onClick={onClose} variant="ghost">
            {tr("common.cancel")}
          </Button>
          <Button form="edit-patient-form" loading={saving} type="submit">
            {tr("patientsStaff.saveChanges")}
          </Button>
        </>
      }
      onClose={onClose}
      open={open}
      size="xl"
      title={tr("patientsStaff.editDetailsOf", { name: n(patient.fullName) })}
    >
      <form className="space-y-6" id="edit-patient-form" onSubmit={handleSubmit}>
        <PatientFormFields errors={errors} form={form} onChange={update} />
      </form>
    </Dialog>
  );
}
