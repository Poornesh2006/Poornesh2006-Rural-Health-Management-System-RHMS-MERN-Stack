import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Input, Select, Textarea } from "../ui/Input";
import { getErrorMessage, useToast } from "../ui/Toast";
import { api } from "../../services/api";
import { METRICS, SUGAR_CONTEXTS, contextLabel, metricLabel, weekdayName } from "./health-utils";

const MAX_TIMES = 4;
const DEFAULT_TIMES = { bp: ["08:00", "20:00"], sugar: ["07:30"], weight: ["07:30"], temperature: ["08:00"], pulse: ["08:00"] };

/**
 * Doctor: what the patient should check at home and when. Each time becomes
 * a "Time to check your BP" reminder in the patient's language.
 */
export function TrackingPlanDialog({ open, onClose, onSaved, patientId, plan }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [items, setItems] = useState(() => (plan?.items?.length ? plan.items.map((item) => ({ ...item, weekday: item.weekday || 1 })) : [newItem("bp")]));
  const [note, setNote] = useState(plan?.note || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const update = (index, patch) => setItems((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const unused = METRICS.filter((metric) => metric === "sugar" || !items.some((item) => item.metric === metric));

  async function save() {
    setError("");
    const keys = items.map((item) => `${item.metric}:${item.metric === "sugar" ? item.context : ""}`);
    if (!items.length) return setError(t("health.planForm.needOne"));
    if (new Set(keys).size !== keys.length) return setError(t("health.planForm.duplicate"));
    if (items.some((item) => !item.times.length || item.times.some((time) => !time))) return setError(t("health.planForm.needTime"));
    setSaving(true);
    try {
      const body = {
        note,
        items: items.map((item) => ({
          metric: item.metric,
          frequency: item.frequency,
          weekday: item.frequency === "weekly" ? Number(item.weekday) : null,
          times: item.times,
          context: item.metric === "sugar" ? item.context : null,
        })),
      };
      const response = await api.put(`/patients/${patientId}/health/plan`, body);
      toast.success(t("health.planForm.saved"));
      onSaved(response.data.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      description={t("health.planForm.description")}
      footer={
        <>
          <Button onClick={onClose} variant="secondary">
            {t("health.form.cancel")}
          </Button>
          <Button loading={saving} onClick={save}>
            {t("health.planForm.save")}
          </Button>
        </>
      }
      onClose={onClose}
      open={open}
      size="lg"
      title={t("health.planForm.title")}
    >
      <div className="space-y-4">
        {items.map((item, index) => (
          <fieldset className="space-y-3 rounded-xl border border-line p-4" key={`${index}-${item.metric}`}>
            <div className="flex items-end gap-3">
              <Select
                label={t("health.planForm.measure")}
                onChange={(event) => update(index, newItem(event.target.value))}
                value={item.metric}
                wrapperClassName="flex-1"
              >
                {[item.metric, ...unused.filter((metric) => metric !== item.metric)].map((metric) => (
                  <option key={metric} value={metric}>
                    {metricLabel(metric)}
                  </option>
                ))}
              </Select>
              <Button aria-label={t("health.planForm.remove")} onClick={() => setItems((current) => current.filter((_, i) => i !== index))} size="icon" variant="ghost">
                <FiTrash2 aria-hidden="true" />
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {item.metric === "sugar" ? (
                <Select label={t("health.planForm.when")} onChange={(event) => update(index, { context: event.target.value })} value={item.context}>
                  {SUGAR_CONTEXTS.map((context) => (
                    <option key={context} value={context}>
                      {contextLabel(context)}
                    </option>
                  ))}
                </Select>
              ) : null}
              <Select label={t("health.planForm.howOften")} onChange={(event) => update(index, { frequency: event.target.value })} value={item.frequency}>
                <option value="daily">{t("health.planForm.daily")}</option>
                <option value="weekly">{t("health.planForm.weekly")}</option>
              </Select>
              {item.frequency === "weekly" ? (
                <Select label={t("health.planForm.day")} onChange={(event) => update(index, { weekday: Number(event.target.value) })} value={item.weekday}>
                  {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                    <option key={day} value={day}>
                      {weekdayName(day)}
                    </option>
                  ))}
                </Select>
              ) : null}
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-fg">{t("health.planForm.times")}</p>
              <div className="flex flex-wrap items-end gap-2">
                {item.times.map((time, timeIndex) => (
                  <div className="flex items-center gap-1" key={`time-${timeIndex}`}>
                    <Input
                      aria-label={t("health.planForm.timeN", { n: timeIndex + 1 })}
                      className="w-32"
                      onChange={(event) => update(index, { times: item.times.map((value, i) => (i === timeIndex ? event.target.value : value)) })}
                      type="time"
                      value={time}
                    />
                    {item.times.length > 1 ? (
                      <Button aria-label={t("health.planForm.removeTime")} onClick={() => update(index, { times: item.times.filter((_, i) => i !== timeIndex) })} size="icon" variant="ghost">
                        <FiTrash2 aria-hidden="true" size={14} />
                      </Button>
                    ) : null}
                  </div>
                ))}
                {item.times.length < MAX_TIMES ? (
                  <Button onClick={() => update(index, { times: [...item.times, "12:00"] })} size="sm" variant="outline">
                    <FiPlus aria-hidden="true" /> {t("health.planForm.addTime")}
                  </Button>
                ) : null}
              </div>
            </div>
          </fieldset>
        ))}

        {unused.length ? (
          <Button onClick={() => setItems((current) => [...current, newItem(unused.find((metric) => !current.some((item) => item.metric === metric)) || "sugar")])} variant="outline">
            <FiPlus aria-hidden="true" /> {t("health.planForm.addMeasure")}
          </Button>
        ) : null}

        <Textarea label={t("health.planForm.note")} maxLength={300} onChange={(event) => setNote(event.target.value)} placeholder={t("health.planForm.notePlaceholder")} rows={2} value={note} />
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}

function newItem(metric) {
  return { metric, frequency: "daily", weekday: 1, times: [...DEFAULT_TIMES[metric]], context: metric === "sugar" ? "fasting" : null };
}
