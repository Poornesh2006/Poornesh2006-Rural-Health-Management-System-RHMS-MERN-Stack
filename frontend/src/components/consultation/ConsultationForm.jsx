import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiPlus, FiX } from "react-icons/fi";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { Input, Select, Textarea } from "../ui/Input";
import { getErrorMessage, useToast } from "../ui/Toast";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { addDays, FOOD_LABELS, SLOT_LABELS, todayIso } from "../../utils/care-plan";
import { MedicineRow, newMedicine, packQuantity } from "./MedicineRow";

const VITALS = [
  ["systolicBp", 60, 260], ["diastolicBp", 30, 180], ["pulse", 30, 220], ["temperatureC", 30, 45], ["spo2", 40, 100], ["weightKg", 1, 300], ["bloodGlucose", 20, 600],
];
const EMPTY = { complaint: "", symptoms: "", diagnosis: "", notes: "", advice: "", vitals: {}, medicines: [], tests: [], urgentTests: false, remind: true };

/** Unfinished notes stay on this device until the visit is finished. */
const draftKey = (id) => `rhms-consultation-${id}`;
function readDraft(id) {
  try {
    return { ...EMPTY, ...JSON.parse(window.sessionStorage.getItem(draftKey(id)) || "{}") };
  } catch {
    return EMPTY;
  }
}

/** Notes, medicines and tests for the patient in the room. onDone(result) after saving. */
export function ConsultationForm({ entry, onDone }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [form, setForm] = useState(() => readDraft(entry._id));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const stock = useApi("/pharmacy/medicines", { limit: 200, activeStatus: "true" }).data?.items || [];
  const catalogue = useApi("/laboratory/tests").data || [];

  useEffect(() => {
    window.sessionStorage.setItem(draftKey(entry._id), JSON.stringify(form));
  }, [entry._id, form]);

  const update = (patch) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !(key in patch))));
  };
  const field = (name) => ({ error: errors[name], onChange: (event) => update({ [name]: event.target.value }), value: form[name] });
  const changeMedicine = (key, patch) => update({ medicines: form.medicines.map((item) => (item.key === key ? { ...item, ...patch } : item)) });

  function check() {
    const found = {};
    if (form.complaint.trim().length < 3) found.complaint = t("consult.need.complaint");
    if (form.diagnosis.trim().length < 3) found.diagnosis = t("consult.need.diagnosis");
    const isComplete = (item) => item.name.trim().length >= 2 && item.dose.trim() && item.slots.length && Number(item.days) >= 1 && Number(item.days) <= 180;
    const bad = form.medicines.find((item) => !isComplete(item));
    if (bad) found.medicines = { [bad.key]: t("consult.need.medicine") };
    for (const [name, min, max] of VITALS) {
      const value = form.vitals[name];
      if (value && (Number(value) < min || Number(value) > max)) found[name] = t("consult.need.range", { min, max });
    }
    return found;
  }

  /** The patient's own dose reminders come from their medicine plan. */
  async function addReminders() {
    const start = todayIso();
    const results = await Promise.allSettled(
      form.medicines.map((item) =>
        api.post(`/patients/${entry.patientId}/care-plan/medications`, {
          name: item.name.trim(), strength: item.strength, form: item.form, dose: item.dose, slots: item.slots, foodTiming: item.foodTiming,
          startDate: start, endDate: addDays(start, Number(item.days) - 1), expiryDate: "", instructions: "",
        }),
      ),
    );
    const failed = results.filter((result) => result.status === "rejected").length;
    if (failed) toast.error(t("consult.remindersFailed", { count: failed }));
  }

  async function submit(event) {
    event.preventDefault();
    const found = check();
    setErrors(found);
    if (Object.keys(found).length) {
      window.requestAnimationFrame(() => document.querySelector("#consultation-form [aria-invalid=true]")?.focus());
      return;
    }
    setSaving(true);
    try {
      const response = await api.post("/consultations/complete", {
        queueEntryId: entry._id,
        complaint: form.complaint.trim(),
        symptoms: form.symptoms.split(",").map((item) => item.trim()).filter(Boolean),
        diagnosis: form.diagnosis.trim(),
        notes: form.notes,
        advice: form.advice,
        vitals: Object.fromEntries(Object.entries(form.vitals).filter(([, value]) => value !== "")),
        prescription: form.medicines.map((item) => ({
          name: item.name.trim(), strength: item.strength, form: item.form, dose: item.dose,
          frequency: item.slots.map((slot) => SLOT_LABELS[slot]).join(", "),
          duration: t("consult.daysCount", { count: Number(item.days) }),
          instructions: FOOD_LABELS[item.foodTiming],
          quantity: packQuantity(item),
        })),
        labRequests: form.tests.map((testName) => ({ testName, priority: form.urgentTests ? "urgent" : "routine" })),
      });
      if (form.remind && form.medicines.length) await addReminders();
      window.sessionStorage.removeItem(draftKey(entry._id));
      onDone(response.data.data);
    } catch (error) {
      toast.error(getErrorMessage(error));
      setSaving(false);
    }
  }

  return (
    <form className="space-y-6" id="consultation-form" noValidate onSubmit={submit}>
      <Card>
        <CardHeader title={t("consult.examination")} />
        <CardContent className="space-y-4">
          <Input {...field("complaint")} label={t("consult.complaint")} maxLength={300} required />
          <Input {...field("symptoms")} hint={t("consult.symptomsHint")} label={t("consult.symptoms")} maxLength={400} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {VITALS.map(([name, min, max]) => (
              <Input
                key={name}
                error={errors[name]}
                inputMode="decimal"
                label={t(`consult.vitals.${name}`)}
                max={max}
                min={min}
                onChange={(event) => update({ vitals: { ...form.vitals, [name]: event.target.value }, [name]: undefined })}
                step="any"
                type="number"
                value={form.vitals[name] || ""}
              />
            ))}
          </div>
          <Input {...field("diagnosis")} label={t("consult.diagnosis")} maxLength={300} required />
          <Textarea {...field("notes")} label={t("consult.notes")} rows={3} />
          <Textarea {...field("advice")} hint={t("consult.adviceHint")} label={t("consult.advice")} rows={2} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader title={t("consult.medicines")} />
        <CardContent className="space-y-4">
          <datalist id="clinic-medicines">
            {stock.map((medicine) => (
              <option key={medicine._id} value={medicine.genericName}>
                {medicine.strength}
              </option>
            ))}
          </datalist>
          {form.medicines.length ? (
            <ol className="space-y-3">
              {form.medicines.map((item, index) => (
                <MedicineRow
                  key={item.key}
                  error={errors.medicines?.[item.key]}
                  item={item}
                  number={index + 1}
                  onChange={(patch) => changeMedicine(item.key, patch)}
                  onRemove={() => update({ medicines: form.medicines.filter((other) => other.key !== item.key) })}
                  stock={stock}
                />
              ))}
            </ol>
          ) : (
            <p className="text-sm text-fg-muted">{t("consult.noMedicines")}</p>
          )}
          <Button className="w-full sm:w-auto" onClick={() => update({ medicines: [...form.medicines, newMedicine()] })} variant="secondary">
            <FiPlus aria-hidden="true" /> {t("consult.addMedicine")}
          </Button>
          {form.medicines.length ? (
            <label className="flex min-h-11 items-center gap-3 text-sm text-fg">
              <input checked={form.remind} onChange={(event) => update({ remind: event.target.checked })} type="checkbox" />
              {t("consult.remind")}
            </label>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader title={t("consult.tests")} />
        <CardContent className="space-y-3">
          <Select label={t("consult.addTest")} onChange={(event) => event.target.value && update({ tests: [...form.tests, event.target.value] })} value="">
            <option value="">{t("consult.chooseTest")}</option>
            {catalogue
              .filter((item) => item.activeStatus !== false && !form.tests.includes(item.testName))
              .map((item) => (
                <option key={item._id} value={item.testName}>
                  {item.testName}
                </option>
              ))}
          </Select>
          {form.tests.length ? (
            <>
              <ul className="flex flex-wrap gap-2">
                {form.tests.map((name) => (
                  <li key={name} className="flex items-center gap-1 rounded-full bg-primary-soft pl-4 text-sm font-medium text-primary">
                    {name}
                    <button aria-label={t("consult.removeTest", { name })} className="tap inline-flex h-9 w-9 items-center justify-center rounded-full" onClick={() => update({ tests: form.tests.filter((item) => item !== name) })} type="button">
                      <FiX aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
              <label className="flex min-h-11 items-center gap-3 text-sm text-fg">
                <input checked={form.urgentTests} onChange={(event) => update({ urgentTests: event.target.checked })} type="checkbox" />
                {t("consult.urgentTests")}
              </label>
            </>
          ) : null}
        </CardContent>
      </Card>

      <Button className="w-full sm:w-auto" loading={saving} size="lg" type="submit">
        {t("consult.finish")}
      </Button>
    </form>
  );
}
