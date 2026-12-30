import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiArrowDownRight, FiArrowUpRight } from "react-icons/fi";
import { BarList, ColumnChart } from "../../components/charts/Charts";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { DataTable } from "../../components/ui/DataTable";
import { EmptyState, ErrorState } from "../../components/ui/EmptyState";
import { PageHeader } from "../../components/ui/PageHeader";
import { SkeletonRows } from "../../components/ui/Skeleton";
import { StatCard } from "../../components/ui/StatCard";
import { Tabs } from "../../components/ui/Tabs";
import { useApi } from "../../hooks/useApi";
import { formatDay, formatNumber, formatRupees } from "../../utils/format";
import { n } from "../../utils/names";

/** "9 am" for 9, "5 pm" for 17 */
const hourLabel = (hour) => `${hour % 12 || 12} ${hour < 12 ? "am" : "pm"}`;

/** Admin: how the clinic is doing over the last 7, 30 or 90 days. */
export function ClinicInsightsPage() {
  const { t } = useTranslation();
  const [days, setDays] = useState(30);
  const { data, loading, error, reload } = useApi("/dashboard/clinic", { days });

  const change = (value) =>
    value == null ? (
      t("insights.noCompare")
    ) : (
      <span className="inline-flex items-center gap-1">
        {value >= 0 ? <FiArrowUpRight aria-hidden="true" /> : <FiArrowDownRight aria-hidden="true" />}
        {t("insights.change", { percent: `${value > 0 ? "+" : ""}${value}` })}
      </span>
    );
  const daily = (key) => data.daily.map((day) => ({ key: day.day, label: formatDay(day.day), short: formatDay(day.day, data.days === 7 ? { weekday: "short" } : { day: "numeric", month: "short" }), value: day[key] }));
  const list = (items, format) => (items.length ? <BarList format={format} items={items} /> : <EmptyState compact title={t("insights.none")} />);

  return (
    <div className="space-y-6">
      <PageHeader description={t("insights.description")} title={t("insights.title")} />
      <Tabs ariaLabel={t("insights.period")} items={[7, 30, 90].map((value) => ({ value, label: t("insights.days", { count: value }) }))} onChange={setDays} value={days} />
      {error ? <ErrorState description={error} onRetry={reload} /> : null}
      {loading && !data ? <SkeletonRows rows={8} /> : null}
      {data ? (
        <>
          <section aria-label={t("messageCenter.figures")} className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
            <StatCard detail={change(data.figures.visits.change)} label={t("insights.visits")} value={formatNumber(data.figures.visits.value)} />
            <StatCard detail={change(data.figures.newPatients.change)} label={t("insights.newPatients")} value={formatNumber(data.figures.newPatients.value)} />
            <StatCard detail={change(data.figures.income.change)} label={t("insights.income")} value={formatRupees(data.figures.income.value)} />
            <StatCard label={t("insights.noShow")} value={data.figures.noShowPercent == null ? "—" : `${data.figures.noShowPercent}%`} />
            <StatCard label={t("reception.averageWait")} value={data.figures.averageWait == null ? "—" : t("reception.minutes", { count: data.figures.averageWait })} />
            <StatCard detail={t("feedback.answers", { count: data.figures.ratingAnswers })} label={t("insights.rating")} value={data.figures.rating == null ? "—" : `${data.figures.rating} / 5`} />
          </section>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader title={t("insights.visitsPerDay")} />
              <CardContent>
                <ColumnChart data={daily("visits")} title={t("insights.visitsPerDay")} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader title={t("insights.incomePerDay")} />
              <CardContent>
                <ColumnChart data={daily("income")} format={formatRupees} title={t("insights.incomePerDay")} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader title={t("insights.diagnoses")} />
              <CardContent>{list(data.diagnoses.map((row) => ({ name: row.name, value: row.count })))}</CardContent>
            </Card>
            <Card>
              <CardHeader title={t("insights.busyHours")} />
              <CardContent>{list(data.hours.map((row) => ({ name: hourLabel(row.hour), value: row.visits })))}</CardContent>
            </Card>
            <Card>
              <CardHeader title={t("insights.villages")} />
              <CardContent>{list(data.villages.map((row) => ({ name: row.name, value: row.count })))}</CardContent>
            </Card>
            <Card>
              <CardHeader title={t("insights.methods")} />
              <CardContent>{list(data.methods.map((row) => ({ name: t(`bills.methods.${row.method}`), value: row.amount })), formatRupees)}</CardContent>
            </Card>
          </div>
          <section>
            <h2 className="mb-3 text-lg font-semibold text-fg">{t("insights.doctors")}</h2>
            <DataTable
              columns={[
                { key: "name", label: t("checkIn.doctor"), render: (value) => <span className="font-medium">{n(value)}</span> },
                { key: "visits", label: t("insights.visits") },
                { key: "patients", label: t("navigation.patients") },
                { key: "rating", label: t("insights.rating"), render: (value) => value ?? "—" },
              ]}
              getRowKey={(row) => row.name}
              rows={data.doctors}
            />
          </section>
        </>
      ) : null}
    </div>
  );
}
