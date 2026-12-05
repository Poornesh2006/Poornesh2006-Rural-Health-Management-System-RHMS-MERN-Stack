import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiCheck, FiCheckCircle } from "react-icons/fi";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { getErrorMessage, useToast } from "../ui/Toast";
import { api } from "../../services/api";
import { FOOD_LABELS, SLOT_LABELS, formatTime } from "../../utils/care-plan";
import { cn } from "../../lib/cn";

const STATUS = {
  pending: { tone: "neutral", key: "patientHome.doseUpcoming" },
  missed: { tone: "danger", key: "patientHome.doseMissed" },
  skipped: { tone: "warning", key: "patientHome.doseSkipped" },
};

/**
 * Today's doses for the signed-in patient, each with a big "Taken" button
 * (shown from 1 hour before the dose) and an "Undo" for mistakes.
 * Calls onChanged() after a change so the weekly summary refreshes.
 */
export function TodayDoses({ doses, onChanged }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [items, setItems] = useState(doses);
  const [busyId, setBusyId] = useState(null);

  // Take fresh data whenever the parent reloads.
  useEffect(() => setItems(doses), [doses]);

  async function update(dose, action) {
    setBusyId(dose.id);
    try {
      const response = await api.post(`/me/doses/${dose.id}/${action}`);
      setItems((current) => current.map((item) => (item.id === dose.id ? response.data.data : item)));
      toast.success(action === "taken" ? t("patientHome.doseSaved") : t("patientHome.doseUndone"));
      onChanged?.();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  }

  if (!items.length) {
    return <p className="text-sm text-fg-muted">{t("patientHome.noDosesToday")}</p>;
  }

  return (
    <ul className="divide-y divide-line">
      {items.map((dose) => {
        const taken = dose.status === "taken";
        const status = STATUS[dose.status] || STATUS.pending;
        return (
          <li key={dose.id} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                  taken ? "bg-success-soft text-success" : "bg-surface-muted text-fg-muted",
                )}
              >
                {taken ? <FiCheckCircle size={18} /> : <span className="text-xs font-semibold">{formatTime(dose.scheduledFor).replace(/\s?[ap]m/i, "")}</span>}
              </span>
              <div className="min-w-0">
                <p className={cn("font-medium text-fg", taken && "text-fg-secondary")}>
                  {dose.medicine.name} {dose.medicine.strength}
                </p>
                <p className="text-sm text-fg-secondary">
                  {SLOT_LABELS[dose.slot]} · {formatTime(dose.scheduledFor)} · {dose.medicine.dose}
                  {FOOD_LABELS[dose.medicine.foodTiming] && dose.medicine.foodTiming !== "any_time" ? ` · ${FOOD_LABELS[dose.medicine.foodTiming]}` : ""}
                </p>
                {taken && dose.takenAt ? (
                  <p className="text-sm text-success">{t("patientHome.takenAt", { time: formatTime(dose.takenAt) })}</p>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2 pl-12 sm:pl-0">
              {!taken && !dose.canTake ? <Badge tone={status.tone}>{t(status.key)}</Badge> : null}
              {!taken && dose.canTake ? (
                <>
                  {dose.status === "missed" ? <Badge tone="danger">{t("patientHome.doseMissed")}</Badge> : null}
                  <Button
                    aria-label={`${t("patientHome.markTaken")}: ${dose.medicine.name}, ${formatTime(dose.scheduledFor)}`}
                    loading={busyId === dose.id}
                    onClick={() => update(dose, "taken")}
                    size="md"
                    variant={dose.status === "missed" ? "secondary" : "success"}
                  >
                    <FiCheck aria-hidden="true" size={16} />
                    {dose.status === "missed" ? t("patientHome.markTakenLate") : t("patientHome.markTaken")}
                  </Button>
                </>
              ) : null}
              {taken && dose.canUndo ? (
                <Button loading={busyId === dose.id} onClick={() => update(dose, "undo")} size="sm" variant="ghost">
                  {t("patientHome.undo")}
                </Button>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
