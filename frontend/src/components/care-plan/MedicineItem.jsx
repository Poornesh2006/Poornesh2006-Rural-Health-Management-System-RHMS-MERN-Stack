import { useTranslation } from "react-i18next";
import { FiAlertTriangle } from "react-icons/fi";
import { Badge } from "../ui/Badge";
import { describeSchedule, formatDate } from "../../utils/care-plan";

const STATUS_TONE = { active: "success", completed: "neutral", stopped: "danger" };

/**
 * One medicine course: name, how to take it, dates and warnings.
 * Used by both the doctor's care plan card and the patient's home page.
 * `actions` is an optional slot for Edit / Stop buttons.
 */
export function MedicineItem({ medicine, actions }) {
  const { t } = useTranslation();
  const statusCode = STATUS_TONE[medicine.status] ? medicine.status : "active";
  const notStarted = medicine.status === "active" && !medicine.hasStarted;

  return (
    <li className="rounded-lg border border-line p-3 sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-semibold text-fg">
              {medicine.name}
              {medicine.strength ? <span className="font-normal text-fg-secondary"> {medicine.strength}</span> : null}
            </h4>
            <Badge tone={STATUS_TONE[statusCode]}>{t(`medicine.status.${statusCode}`)}</Badge>
            {notStarted ? <Badge tone="info">{t("medicine.starts", { date: formatDate(medicine.startDate) })}</Badge> : null}
          </div>
          <p className="text-sm text-fg">{describeSchedule(medicine)}</p>
          <p className="text-sm text-fg-muted">
            {formatDate(medicine.startDate)} – {formatDate(medicine.endDate)}
            {medicine.status === "active" && medicine.hasStarted ? ` · ${t("medicine.daysLeft", { count: medicine.daysLeft })}` : ""}
            {medicine.expiryDate ? ` · ${t("medicine.expires", { date: formatDate(medicine.expiryDate) })}` : ""}
          </p>
          {medicine.instructions ? <p className="text-sm text-fg-secondary">{medicine.instructions}</p> : null}
          {medicine.status === "stopped" && medicine.stopReason ? (
            <p className="text-sm text-fg-muted">{t("medicine.stoppedBecause", { reason: medicine.stopReason })}</p>
          ) : null}
          {medicine.status === "active" && medicine.expiresBeforeEnd ? (
            <p className="flex items-center gap-1.5 text-sm text-warning">
              <FiAlertTriangle aria-hidden="true" size={14} />
              {t("medicine.expiresBeforeEnd")}
            </p>
          ) : null}
        </div>
        {actions ? <div className="flex shrink-0 gap-2">{actions}</div> : null}
      </div>
    </li>
  );
}
