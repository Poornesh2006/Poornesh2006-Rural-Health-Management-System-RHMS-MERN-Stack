import { useEffect, useState } from "react";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Input, Textarea } from "../ui/Input";
import { getErrorMessage, useToast } from "../ui/Toast";
import { api } from "../../services/api";
import { serverFieldErrors } from "../../utils/care-plan";
import { tr } from "../../i18n";

/** "YYYY-MM-DDTHH:mm" for <input type="datetime-local">, in the browser's time. */
function localInputValue(date) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Suggested default: one week from now at 10:00. */
function defaultVisitTime() {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  date.setHours(10, 0, 0, 0);
  return localInputValue(date);
}

/**
 * Set or change a patient's next visit. `current` is the existing scheduled
 * visit (or null). Calls onSaved(carePlan) with the server's updated plan.
 */
export function NextVisitDialog({ open, onClose, patientId, current, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ scheduledAt: "", reason: "", notes: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm({
      scheduledAt: current?.localDateTime || defaultVisitTime(),
      reason: current?.reason || "",
      notes: current?.notes || "",
    });
  }, [open, current]);

  function update(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  }

  function validate() {
    const next = {};
    if (!form.scheduledAt) next.scheduledAt = tr("carePlan.chooseDateTimeNext");
    else if (new Date(form.scheduledAt) <= new Date()) next.scheduledAt = tr("carePlan.nextVisitMustFuture");
    return next;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      const response = await api.put(`/patients/${patientId}/care-plan/next-visit`, form);
      toast.success(current ? tr("carePlan.nextVisitUpdated") : tr("carePlan.nextVisitScheduled"));
      onSaved(response.data.data);
      onClose();
    } catch (error) {
      const fieldErrors = serverFieldErrors(error);
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      description={tr("carePlan.patientGetsRemindersDay")}
      footer={
        <>
          <Button onClick={onClose} type="button" variant="ghost">
            {tr("carePlan.cancel")}
          </Button>
          <Button form="next-visit-form" loading={saving} type="submit">
            {current ? tr("carePlan.saveChanges") : tr("carePlan.scheduleVisit")}
          </Button>
        </>
      }
      onClose={onClose}
      open={open}
      size="md"
      title={current ? tr("carePlan.changeNextVisit") : tr("carePlan.setNextVisit")}
    >
      <form className="space-y-4" id="next-visit-form" noValidate onSubmit={handleSubmit}>
        <Input
          data-autofocus
          error={errors.scheduledAt}
          label={tr("carePlan.dateTime")}
          min={localInputValue(new Date())}
          onChange={(event) => update("scheduledAt", event.target.value)}
          required
          type="datetime-local"
          value={form.scheduledAt}
        />
        <Input
          error={errors.reason}
          label={tr("carePlan.reasonVisit")}
          maxLength={200}
          onChange={(event) => update("reason", event.target.value)}
          placeholder={tr("carePlan.eGSugarReview")}
          value={form.reason}
        />
        <Textarea
          error={errors.notes}
          hint={tr("carePlan.visiblePatient")}
          label={tr("carePlan.instructionsPatient")}
          maxLength={500}
          onChange={(event) => update("notes", event.target.value)}
          placeholder={tr("carePlan.eGComeFasting")}
          rows={3}
          value={form.notes}
        />
      </form>
    </Dialog>
  );
}
