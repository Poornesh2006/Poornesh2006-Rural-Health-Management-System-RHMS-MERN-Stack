import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiAlertTriangle, FiCalendar, FiClipboard, FiDroplet, FiFileText, FiHeart, FiShield, FiUserPlus, FiXCircle } from "react-icons/fi";
import { GiPill } from "react-icons/gi";
import { useApi } from "../../hooks/useApi";
import { formatDay } from "../../utils/format";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { EmptyState, ErrorState } from "../ui/EmptyState";
import { FilterBar } from "../ui/FilterBar";
import { SkeletonRows } from "../ui/Skeleton";

const ICONS = { visit: FiClipboard, prescription: GiPill, lab: FiDroplet, vaccine: FiShield, missed: FiXCircle, upcoming: FiCalendar, report: FiFileText, course: GiPill, reading: FiHeart, registered: FiUserPlus };
const GROUPS = { visits: ["visit", "missed", "upcoming"], medicines: ["prescription", "course"], results: ["lab", "report", "reading"], vaccines: ["vaccine"] };
const STEP = 25;

/** Everything that happened to one patient, newest first, grouped by month. url: /me/timeline or /patients/:id/timeline */
export function TimelineSection({ url }) {
  const { t } = useTranslation();
  const { data, loading, error, reload } = useApi(url);
  const [group, setGroup] = useState(null);
  const [shown, setShown] = useState(STEP);

  const events = useMemo(() => (data || []).filter((event) => !group || GROUPS[group].includes(event.type)), [data, group]);
  const months = useMemo(() => {
    const list = [];
    for (const event of events.slice(0, shown)) {
      const month = formatDay(event.at, { month: "long", year: "numeric" });
      if (list.at(-1)?.month !== month) list.push({ month, events: [] });
      list.at(-1).events.push(event);
    }
    return list;
  }, [events, shown]);

  if (loading && !data) return <SkeletonRows rows={6} />;
  if (error) return <ErrorState description={error} onRetry={reload} />;

  return (
    <Card>
      <FilterBar
        ariaLabel={t("ui.filters")}
        filters={Object.keys(GROUPS).map((value) => ({ value, label: t(`timeline.groups.${value}`) }))}
        onChange={(value) => {
          setGroup(value);
          setShown(STEP);
        }}
        value={group}
      />
      {events.length ? null : <EmptyState className="mt-4" compact title={t("timeline.empty")} />}
      {months.map(({ month, events: list }) => (
        <section key={month} className="mt-6">
          <h3 className="text-sm font-semibold text-fg-muted">{month}</h3>
          <ol className="mt-3 space-y-5 border-l-2 border-line pl-6">
            {list.map((event) => {
              const Icon = ICONS[event.type] || FiFileText;
              const alarming = event.flag === "critical" || event.type === "missed" || event.status === "urgent";
              return (
                <li key={`${event.type}-${event.id}`} className="relative">
                  <span aria-hidden="true" className={`absolute -left-[2.3rem] flex h-7 w-7 items-center justify-center rounded-full ring-4 ring-[var(--color-surface)] ${alarming ? "bg-danger-soft text-danger" : "bg-primary-soft text-primary"}`}>
                    <Icon size={14} />
                  </span>
                  <p className="text-sm text-fg-muted">
                    {formatDay(event.at)} · {t(`timeline.types.${event.type}`)}
                  </p>
                  <p className="break-words font-medium text-fg">
                    {event.type === "reading" ? `${t(`health.metrics.${event.metric}`)}: ${t(`health.status.${event.status}`)}` : event.title}
                    {event.number ? ` · ${t("timeline.dose", { number: event.number })}` : ""}
                  </p>
                  {event.flag === "critical" ? (
                    <p className="flex items-center gap-1 text-sm text-danger">
                      <FiAlertTriangle aria-hidden="true" size={14} /> {t("timeline.critical")}
                    </p>
                  ) : null}
                  {event.detail ? <p className="text-sm text-fg-secondary">{event.detail}</p> : null}
                  {event.person ? <p className="text-sm text-fg-muted">{event.person}</p> : null}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      {events.length > shown ? (
        <Button className="mt-6 w-full" onClick={() => setShown((current) => current + STEP)} variant="secondary">
          {t("timeline.more")}
        </Button>
      ) : null}
    </Card>
  );
}
