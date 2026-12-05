import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Input, Select, Textarea } from "../ui/Input";
import { getErrorMessage, useToast } from "../ui/Toast";
import { api } from "../../services/api";
import { serverFieldErrors } from "../../utils/care-plan";
import { LIMITS, METRICS, SUGAR_CONTEXTS, UNITS, adviceFor, contextLabel, formatReading, metricLabel, nowForInput, statusLabel } from "./health-utils";

/**
 * "Add a reading". Big number fields with the unit shown, sensible checks
 * (so a typo like 1200 is caught here, in the person's language), and after
 * saving a gentle note if the reading is outside the usual range.
 *
 * `endpoint`: "/me/health/readings" (patient app) or
 *             "/patients/<id>/health/readings" (clinic staff).
 */
export function ReadingDialog({ open, onClose, onSaved, endpoint, initialMetric = "bp" }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [form, setForm] = useState(() => blank(initialMetric));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(null);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  function close() {
    setForm(blank(initialMetric));
    setErrors({});
    setSaved(null);
    onClose();
  }

  function check() {
    const found = {};
    const inRange = (key, value, limitKey = key) => {
      const [min, max] = LIMITS[limitKey];
      if (value === "" || value == null) found[key] = t("health.form.required");
      else if (!(Number(value) >= min && Number(value) <= max)) found[key] = t("health.form.between", { min, max });
    };
    if (form.metric === "bp") {
      inRange("systolic", form.systolic);
      inRange("diastolic", form.diastolic);
      if (!found.systolic && !found.diastolic && Number(form.diastolic) >= Number(form.systolic)) found.diastolic = t("health.form.upperBigger");
    } else {
      inRange("value", form.value, form.metric);
    }
    if (!form.takenAt) found.takenAt = t("health.form.required");
    else if (new Date(form.takenAt) > new Date(Date.now() + 5 * 60000)) found.takenAt = t("health.form.noFuture");
    return found;
  }

  async function submit(event) {
    event.preventDefault();
    const found = check();
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const body = { metric: form.metric, takenAt: form.takenAt, note: form.note };
      if (form.metric === "bp") Object.assign(body, { systolic: Number(form.systolic), diastolic: Number(form.diastolic) });
      else body.value = Number(form.value);
      if (form.metric === "sugar") body.context = form.context;
      const response = await api.post(endpoint, body);
      const reading = response.data.data;
      onSaved?.(reading);
      if (reading.status === "normal") {
        toast.success(t("health.form.savedNormal"));
        close();
      } else {
        setSaved(reading); // show the gentle note before closing
      }
    } catch (error) {
      const fieldErrors = serverFieldErrors(error);
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  if (saved) {
    return (
      <Dialog
        footer={<Button onClick={close}>{t("health.form.ok")}</Button>}
        onClose={close}
        open={open}
        title={t("health.form.savedTitle")}
      >
        <div className={`rounded-xl p-4 ${saved.status === "urgent" ? "bg-danger-soft" : "bg-warning-soft"}`}>
          <p className="text-2xl font-semibold text-fg">
            {formatReading(saved)} <span className="text-base font-normal text-fg-secondary">{UNITS[saved.metric]}</span>
          </p>
          <p className={`mt-1 text-sm font-semibold ${saved.status === "urgent" ? "text-danger" : "text-warning"}`}>{statusLabel(saved.status)}</p>
          <p className="mt-2 text-sm text-fg">{adviceFor(saved)}</p>
        </div>
      </Dialog>
    );
  }

  const unit = UNITS[form.metric];
  return (
    <Dialog
      description={t("health.form.description")}
      footer={
        <>
          <Button onClick={close} variant="secondary">
            {t("health.form.cancel")}
          </Button>
          <Button form="reading-form" loading={saving} type="submit">
            {t("health.form.save")}
          </Button>
        </>
      }
      onClose={close}
      open={open}
      title={t("health.form.title")}
    >
      <form className="space-y-4" id="reading-form" noValidate onSubmit={submit}>
        <Select label={t("health.form.what")} onChange={(event) => { setForm((current) => ({ ...blank(event.target.value), takenAt: current.takenAt, note: current.note })); setErrors({}); }} value={form.metric}>
          {METRICS.map((metric) => (
            <option key={metric} value={metric}>
              {metricLabel(metric)}
            </option>
          ))}
        </Select>

        {form.metric === "bp" ? (
          <div className="grid grid-cols-2 gap-3">
            <Input data-autofocus error={errors.systolic} hint={t("health.form.upperHint")} inputMode="numeric" label={t("health.form.upper", { unit })} onChange={set("systolic")} type="number" value={form.systolic} />
            <Input error={errors.diastolic} hint={t("health.form.lowerHint")} inputMode="numeric" label={t("health.form.lower", { unit })} onChange={set("diastolic")} type="number" value={form.diastolic} />
          </div>
        ) : (
          <Input
            data-autofocus
            error={errors.value}
            inputMode="decimal"
            label={t("health.form.value", { metric: metricLabel(form.metric), unit })}
            onChange={set("value")}
            step={form.metric === "temperature" || form.metric === "weight" ? "0.1" : "1"}
            type="number"
            value={form.value}
          />
        )}

        {form.metric === "sugar" ? (
          <Select label={t("health.form.when")} onChange={set("context")} value={form.context}>
            {SUGAR_CONTEXTS.map((context) => (
              <option key={context} value={context}>
                {contextLabel(context)}
              </option>
            ))}
          </Select>
        ) : null}

        <Input error={errors.takenAt} label={t("health.form.takenAt")} max={nowForInput()} onChange={set("takenAt")} type="datetime-local" value={form.takenAt} />
        <Textarea error={errors.note} label={t("health.form.note")} maxLength={300} onChange={set("note")} placeholder={t("health.form.notePlaceholder")} rows={2} value={form.note} />
      </form>
    </Dialog>
  );
}

function blank(metric) {
  return { metric, systolic: "", diastolic: "", value: "", context: "fasting", takenAt: nowForInput(), note: "" };
}
