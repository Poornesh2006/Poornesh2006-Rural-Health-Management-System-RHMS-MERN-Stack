import { useTranslation } from "react-i18next";
import { cn } from "../../lib/cn";
import { currentLocale } from "../../i18n";

/** "Mon" for "2026-12-07". */
function weekday(isoDate, language) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(currentLocale(), { weekday: "short", timeZone: "UTC" });
}

function tone(percent) {
  if (percent === null) return "bg-line-strong";
  if (percent >= 80) return "bg-success";
  if (percent >= 50) return "bg-warning";
  return "bg-danger";
}

/**
 * Doses taken over the last 7 days: a headline number plus one bar per day.
 * Colour is never the only signal — every bar has a text label for screen
 * readers and a tooltip.
 */
export function AdherenceSummary({ adherence, showAdvice = false }) {
  const { t, i18n } = useTranslation();
  if (!adherence) return null;

  if (!adherence.due) {
    return <p className="text-sm text-fg-muted">{t("patientHome.adherenceNone")}</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className="text-3xl font-bold text-fg">{adherence.percent}%</p>
        <p className="text-sm text-fg-secondary">{t("patientHome.adherenceSummary", { taken: adherence.taken, due: adherence.due })}</p>
      </div>

      <ol className="flex items-end gap-2" aria-label={t("patientHome.thisWeek")}>
        {adherence.daily.map((day) => {
          const percent = day.due ? Math.round((day.taken / day.due) * 100) : null;
          const label = `${weekday(day.date, i18n.language)}: ${day.due ? t("patientHome.adherenceSummary", { taken: day.taken, due: day.due }) : "—"}`;
          return (
            <li key={day.date} className="flex flex-1 flex-col items-center gap-1" title={label}>
              <span className="sr-only">{label}</span>
              <div aria-hidden="true" className="flex h-16 w-full max-w-[2.5rem] items-end overflow-hidden rounded-md bg-surface-muted">
                <div className={cn("w-full rounded-md", tone(percent))} style={{ height: `${percent === null ? 6 : Math.max(percent, 6)}%` }} />
              </div>
              <span aria-hidden="true" className="text-xs text-fg-muted">
                {weekday(day.date, i18n.language)}
              </span>
            </li>
          );
        })}
      </ol>

      {showAdvice ? (
        <p className={cn("text-sm", adherence.percent >= 80 ? "text-success" : "text-fg-secondary")}>
          {adherence.percent >= 80 ? t("patientHome.adherenceGood") : t("patientHome.adherenceLow")}
        </p>
      ) : null}
    </div>
  );
}
