import { useEffect, useState } from "react";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Input, Select, Textarea } from "../ui/Input";
import { getErrorMessage, useToast } from "../ui/Toast";
import { api } from "../../services/api";
import { cn } from "../../lib/cn";
import { addDays, FOOD_OPTIONS, FORM_OPTIONS, SLOT_OPTIONS, serverFieldErrors, todayIso } from "../../utils/care-plan";
import { tr } from "../../i18n";

const MAX_COURSE_DAYS = 180;

function emptyForm() {
  const start = todayIso();
  return {
    name: "",
    strength: "",
    form: "tablet",
    dose: "1 tablet",
    slots: ["morning", "night"],
    foodTiming: "after_food",
    startDate: start,
    endDate: addDays(start, 4),
    expiryDate: "",
    instructions: "",
  };
}

/** Whole days from start to end, inclusive (both "YYYY-MM-DD"). */
function courseDays(start, end) {
  if (!start || !end) return 0;
  return Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1;
}

/**
 * Add a medicine course, or edit one (`medicine` given). Changing an active
 * course rebuilds the patient's future dose reminders on the server.
 */
export function MedicationDialog({ open, onClose, patientId, medicine, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const editing = Boolean(medicine);
  const today = todayIso();

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      medicine
        ? {
            name: medicine.name,
            strength: medicine.strength || "",
            form: medicine.form || "tablet",
            dose: medicine.dose,
            slots: medicine.slots,
            foodTiming: medicine.foodTiming,
            startDate: medicine.startDate,
            endDate: medicine.endDate,
            expiryDate: medicine.expiryDate || "",
            instructions: medicine.instructions || "",
          }
        : emptyForm(),
    );
  }, [open, medicine]);

  function update(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  }

  function toggleSlot(slot) {
    update("slots", form.slots.includes(slot) ? form.slots.filter((item) => item !== slot) : [...form.slots, slot]);
  }

  // Same rules as the server, checked first so mistakes show instantly.
  function validate() {
    const next = {};
    if (form.name.trim().length < 2) next.name = tr("carePlan.medicineNameRequired");
    if (!form.dose.trim()) next.dose = tr("carePlan.doseRequiredExample1");
    if (!form.slots.length) next.slots = tr("carePlan.chooseLeastOneTime");
    const startLocked = editing && medicine.hasStarted && form.startDate === medicine.startDate;
    if (!form.startDate) next.startDate = tr("carePlan.startDateRequired");
    else if (form.startDate < today && !startLocked) next.startDate = tr("carePlan.startDateCanT");
    if (!form.endDate) next.endDate = tr("carePlan.endDateRequired");
    else if (form.endDate < form.startDate) next.endDate = tr("carePlan.endDateMustAfter");
    else if (form.endDate < today) next.endDate = tr("carePlan.endDateCanT");
    else if (courseDays(form.startDate, form.endDate) > MAX_COURSE_DAYS) next.endDate = tr("carePlan.maxCourse", { count: MAX_COURSE_DAYS });
    if (form.expiryDate && form.expiryDate < today) next.expiryDate = tr("carePlan.medicineHasAlreadyExpired");
    return next;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      const url = `/patients/${patientId}/care-plan/medications`;
      const response = editing ? await api.put(`${url}/${medicine.id}`, form) : await api.post(url, form);
      toast.success(editing ? tr("carePlan.medicineUpdatedRemindersAdjusted") : tr("carePlan.medicineAddedRemindersScheduled"));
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

  const days = courseDays(form.startDate, form.endDate);
  const expiresEarly = form.expiryDate && form.endDate && form.expiryDate < form.endDate;

  return (
    <Dialog
      footer={
        <>
          <Button onClick={onClose} type="button" variant="ghost">
            {tr("carePlan.cancel")}
          </Button>
          <Button form="medication-form" loading={saving} type="submit">
            {editing ? tr("carePlan.saveChanges") : tr("carePlan.addMedicine")}
          </Button>
        </>
      }
      onClose={onClose}
      open={open}
      size="lg"
      title={editing ? tr("carePlan.editOne", { name: medicine.name }) : tr("carePlan.addMedicine")}
    >
      <form className="space-y-4" id="medication-form" noValidate onSubmit={handleSubmit}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            data-autofocus
            error={errors.name}
            label={tr("carePlan.medicineName")}
            maxLength={120}
            onChange={(event) => update("name", event.target.value)}
            placeholder={tr("carePlan.eGMetformin")}
            required
            value={form.name}
            wrapperClassName="sm:col-span-2"
          />
          <Input
            error={errors.strength}
            label={tr("carePlan.strength")}
            maxLength={40}
            onChange={(event) => update("strength", event.target.value)}
            placeholder={tr("carePlan.eG500Mg")}
            value={form.strength}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Select error={errors.form} label={tr("carePlan.form")} onChange={(event) => update("form", event.target.value)} value={form.form}>
            {FORM_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option.charAt(0).toUpperCase() + option.slice(1)}
              </option>
            ))}
          </Select>
          <Input
            error={errors.dose}
            label={tr("carePlan.doseEachTime")}
            maxLength={60}
            onChange={(event) => update("dose", event.target.value)}
            placeholder={tr("carePlan.eG1Tablet")}
            required
            value={form.dose}
          />
          <Select
            error={errors.foodTiming}
            label={tr("carePlan.food")}
            onChange={(event) => update("foodTiming", event.target.value)}
            required
            value={form.foodTiming}
          >
            {FOOD_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>

        {/* Times of day: toggle buttons, at least one required */}
        <fieldset aria-describedby={errors.slots ? "slots-error" : undefined}>
          <legend className="mb-1.5 text-sm font-medium text-fg">
            {tr("carePlan.whenToTake")}<span aria-hidden="true" className="ml-0.5 text-danger">*</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {SLOT_OPTIONS.map((slot) => {
              const selected = form.slots.includes(slot.value);
              return (
                <button
                  key={slot.value}
                  aria-pressed={selected}
                  className={cn(
                    "flex min-w-[7rem] flex-col items-start rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                    selected ? "border-primary bg-primary-soft text-primary" : "border-line-strong bg-surface text-fg hover:bg-surface-hover",
                  )}
                  onClick={() => toggleSlot(slot.value)}
                  type="button"
                >
                  <span className="font-semibold">{slot.label}</span>
                  <span className="text-xs text-fg-muted">{slot.time}</span>
                </button>
              );
            })}
          </div>
          {errors.slots ? (
            <p className="mt-1.5 text-sm text-danger" id="slots-error" role="alert">
              {errors.slots}
            </p>
          ) : null}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            error={errors.startDate}
            label={tr("carePlan.startDate")}
            min={editing && medicine.hasStarted ? undefined : today}
            onChange={(event) => update("startDate", event.target.value)}
            required
            type="date"
            value={form.startDate}
          />
          <Input
            error={errors.endDate}
            hint={!errors.endDate && days > 0 ? tr("carePlan.courseDays", { count: days }) : undefined}
            label={tr("carePlan.endDate")}
            min={form.startDate > today ? form.startDate : today}
            onChange={(event) => update("endDate", event.target.value)}
            required
            type="date"
            value={form.endDate}
          />
          <Input
            error={errors.expiryDate}
            hint={!errors.expiryDate && expiresEarly ? tr("carePlan.expiresBeforeCourseEnds") : tr("carePlan.fromPackOptional")}
            label={tr("carePlan.medicineExpiry")}
            min={today}
            onChange={(event) => update("expiryDate", event.target.value)}
            type="date"
            value={form.expiryDate}
          />
        </div>

        <Textarea
          error={errors.instructions}
          label={tr("carePlan.extraInstructions")}
          maxLength={300}
          onChange={(event) => update("instructions", event.target.value)}
          placeholder={tr("carePlan.eGDrinkPlenty")}
          rows={2}
          value={form.instructions}
        />
      </form>
    </Dialog>
  );
}
