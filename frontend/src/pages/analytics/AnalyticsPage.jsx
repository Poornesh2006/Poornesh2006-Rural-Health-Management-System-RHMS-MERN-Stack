import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { DataTable } from "../../components/ui/DataTable";
import { Input } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatCard } from "../../components/ui/StatCard";
import { Tabs } from "../../components/ui/Tabs";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { currentLocale, tr } from "../../i18n";
import { useTranslation } from "react-i18next";
import { n } from "../../utils/names";

function AnalyticsFilterBar({ filters, onChange, onApply }) {
  return (
    <Card>
      <CardHeader eyebrow={tr("analyticsPage.sharedFilters")} title={tr("analyticsPage.analyticsFiltersComparison")} />
      <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("analyticsPage.preset")}</span>
          <select
            className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm"
            onChange={(event) => onChange("preset", event.target.value)}
            value={filters.preset}
          >
            <option value="today">{tr("analyticsPage.today")}</option>
            <option value="this_week">{tr("analyticsPage.week")}</option>
            <option value="this_month">{tr("analyticsPage.month")}</option>
            <option value="last_month">{tr("analyticsPage.lastMonth")}</option>
            <option value="this_year">{tr("analyticsPage.year")}</option>
            <option value="custom">{tr("analyticsPage.custom")}</option>
          </select>
        </label>
        <Input label={tr("analyticsPage.from")} onChange={(event) => onChange("from", event.target.value)} type="date" value={filters.from} />
        <Input label={tr("analyticsPage.to")} onChange={(event) => onChange("to", event.target.value)} type="date" value={filters.to} />
        <Input label={tr("analyticsPage.village")} onChange={(event) => onChange("village", event.target.value)} value={filters.village} />
        <Input label={tr("analyticsPage.department")} onChange={(event) => onChange("department", event.target.value)} value={filters.department} />
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("analyticsPage.comparison")}</span>
          <select
            className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm"
            onChange={(event) => onChange("comparison", event.target.value)}
            value={filters.comparison}
          >
            <option value="none">{tr("analyticsPage.none")}</option>
            <option value="previous_period">{tr("analyticsPage.previousPeriod")}</option>
            <option value="previous_month">{tr("analyticsPage.previousMonth")}</option>
            <option value="previous_year">{tr("analyticsPage.previousYear")}</option>
          </select>
        </label>
        <div className="xl:col-span-6">
          <Button onClick={onApply} size="lg" type="button">{tr("analyticsPage.applyFilters")}</Button>
        </div>
      </CardContent>
    </Card>
  );
}

function SimpleBarChart({ title, description, data = [] }) {
  const max = Math.max(...data.map((item) => item.value || item.count || 0), 1);

  return (
    <Card>
      <CardHeader description={description} eyebrow={tr("analyticsPage.chart")} title={title} />
      <CardContent className="space-y-4">
        {data.length ? (
          data.map((item) => {
            const value = item.value ?? item.count ?? 0;
            return (
              <div key={item.label || item.date || item.village || item.doctor || JSON.stringify(item)} className="space-y-2">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium text-[var(--color-foreground)]">{/^Dr\. /.test(item.label || "") ? n(item.label) : item.label || item.date || item.village || n(item.doctor) || item.diagnosis}</span>
                  <span className="text-[var(--color-foreground-muted)]">{value}</span>
                </div>
                <div className="h-3 rounded-full bg-[var(--color-surface-strong)]">
                  <div
                    className="h-3 rounded-r bg-[var(--chart-1)]"
                    style={{ width: `${Math.max((value / max) * 100, 4)}%` }}
                  />
                </div>
              </div>
            );
          })
        ) : (
          <p className="text-sm text-[var(--color-foreground-muted)]">{tr("analyticsPage.insufficientDataChart")}</p>
        )}
      </CardContent>
    </Card>
  );
}

/** KPI names come from the server in English; show them in the app language. */
const kpiLabel = (item) => (item.key ? tr(`analyticsPage.kpi.${item.key}`, { defaultValue: item.label }) : item.label);

function SummaryCards({ metrics = [] }) {
  return (
    <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {metrics.map((item) => (
        <StatCard

          detail={
            item.comparison?.percentageChange === null || item.comparison?.percentageChange === undefined
              ? kpiLabel(item)
              : tr("analyticsPage.vsPrevious", { percent: item.comparison.percentageChange })
          }
          key={item.key || item.label}
          label={kpiLabel(item)}
          value={String(item.value)}
        />
      ))}
    </section>
  );
}

function toEntries(object = {}) {
  return Object.entries(object).map(([label, value]) => ({ label, value: typeof value === "string" && value.startsWith("<") ? Number(value.replace(/\D/g, "")) : value }));
}

// Topics each role may open; the server applies the same rule.
const TAB_ROLES = {
  admin: ["executive", "patients", "appointments", "queue", "doctors", "pharmacy", "laboratory", "vaccination", "village", "disease", "followUps", "dataQuality"],
  doctor: ["patients", "appointments", "queue", "doctors", "pharmacy", "laboratory", "vaccination", "disease", "followUps"],
  nurse: ["patients", "vaccination", "followUps"],
  receptionist: ["patients", "appointments", "queue"],
  pharmacist: ["pharmacy"],
  lab_technician: ["laboratory"],
  health_worker: ["patients", "vaccination", "village", "followUps"],
};

export function AnalyticsPage() {
  useTranslation(); // draws again when Tamil names arrive
  const location = useLocation();
  const { user } = useAuth();
  const allowed = TAB_ROLES[user?.role] || [];
  const [activeTab, setActiveTab] = useState(allowed[0] || "patients");
  const [filters, setFilters] = useState({
    preset: "this_month",
    from: "",
    to: "",
    village: "",
    department: "",
    comparison: "none",
  });
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const [data, setData] = useState({});

  useEffect(() => {
    async function loadAnalytics() {
      const params = Object.fromEntries(Object.entries(appliedFilters).filter(([, value]) => value));
      const endpoints = {
        executive: "/analytics/executive",
        patients: "/analytics/patients",
        appointments: "/analytics/appointments",
        queue: "/analytics/queue",
        doctors: "/analytics/doctors",
        pharmacy: "/analytics/pharmacy",
        laboratory: "/analytics/laboratory",
        vaccination: "/analytics/vaccination",
        village: "/analytics/village-health",
        disease: "/analytics/disease-trends",
        followUps: "/analytics/follow-ups",
        dataQuality: "/analytics/data-quality",
      };

      const response = await api.get(endpoints[activeTab], { params });
      setData(response.data.data);
    }

    loadAnalytics().catch(() => setData({}));
  }, [activeTab, appliedFilters]);

  const executiveMetrics = useMemo(() => data.metrics || [], [data]);

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={getBreadcrumbs(location.pathname)}
        description={tr("analyticsPage.executiveOperationalAnalyticsNow")}
        eyebrow={tr("analyticsPage.analytics")}
        title={tr("analyticsPage.advancedAnalytics")}
      />

      <AnalyticsFilterBar
        filters={filters}
        onApply={() => setAppliedFilters(filters)}
        onChange={(key, value) => setFilters((current) => ({ ...current, [key]: value }))}
      />

      <Tabs
        items={[
          { get label() { return tr("analyticsPage.executive"); }, value: "executive" },
          { get label() { return tr("analyticsPage.patients"); }, value: "patients" },
          { get label() { return tr("analyticsPage.appointments"); }, value: "appointments" },
          { get label() { return tr("analyticsPage.queue"); }, value: "queue" },
          { get label() { return tr("analyticsPage.doctors"); }, value: "doctors" },
          { get label() { return tr("analyticsPage.pharmacy"); }, value: "pharmacy" },
          { get label() { return tr("analyticsPage.laboratory"); }, value: "laboratory" },
          { get label() { return tr("analyticsPage.vaccination"); }, value: "vaccination" },
          { get label() { return tr("analyticsPage.village"); }, value: "village" },
          { get label() { return tr("analyticsPage.disease"); }, value: "disease" },
          { get label() { return tr("analyticsPage.followUps"); }, value: "followUps" },
          { get label() { return tr("analyticsPage.dataQuality"); }, value: "dataQuality" },
        ].filter((item) => allowed.includes(item.value))}
        onChange={setActiveTab}
        value={activeTab}
      />

      {activeTab === "executive" ? (
        <>
          <SummaryCards metrics={executiveMetrics} />
          <section className="grid gap-6 xl:grid-cols-2">
            <SimpleBarChart
              data={Object.entries(data.operations || {}).map(([key, value]) => ({ label: kpiLabel({ key, label: key }), value }))}
              description={tr("analyticsPage.realTimeExecutiveOperational")}
              title={tr("analyticsPage.operationalHighlights")}
            />
            <Card>
              <CardHeader eyebrow={tr("analyticsPage.context")} title={tr("analyticsPage.executiveNotes")} />
              <CardContent className="space-y-3 text-sm text-[var(--color-foreground-muted)]">
                <p>{tr("analyticsPage.metricsAggregatedFromLive")}</p>
                <p>{tr("analyticsPage.comparisonValuesShownOnly")}</p>
                <Badge tone="info">{tr("analyticsPage.lastUpdated")} {data.lastUpdatedAt ? new Date(data.lastUpdatedAt).toLocaleString(currentLocale()) : tr("analyticsPage.pending")}</Badge>
              </CardContent>
            </Card>
          </section>
        </>
      ) : null}

      {activeTab === "patients" ? (
        <section className="grid gap-6 xl:grid-cols-2">
          <SimpleBarChart data={Object.entries(data.distributions?.gender || {}).map(([label, value]) => ({ label, value }))} description={tr("analyticsPage.registrationsGender")} title={tr("analyticsPage.genderDistribution")} />
          <SimpleBarChart data={Object.entries(data.distributions?.ageGroup || {}).map(([label, value]) => ({ label, value }))} description={tr("analyticsPage.configuredAgeBands")} title={tr("analyticsPage.ageGroupDistribution")} />
          <SimpleBarChart data={Object.entries(data.distributions?.village || {}).map(([label, value]) => ({ label, value: typeof value === "string" ? Number(value.replace(/\D/g, "")) : value }))} description={tr("analyticsPage.villageLevelRegistrationsSmall")} title={tr("analyticsPage.villageDistribution")} />
          <Card>
            <CardHeader eyebrow={tr("analyticsPage.drillDown")} title={tr("analyticsPage.highFrequencyVisitors")} />
            <CardContent>
              <DataTable columns={[{ key: "patientId", get label() { return tr("analyticsPage.patientId"); } }, { key: "count", get label() { return tr("analyticsPage.visits"); } }]} rows={data.drilldowns?.highFrequencyVisitors || []} />
            </CardContent>
          </Card>
        </section>
      ) : null}

      {activeTab === "appointments" ? (
        <section className="grid gap-6 xl:grid-cols-2">
          <SimpleBarChart data={(data.trends?.byDay || []).map((item) => ({ label: item.date, value: item.count }))} description={tr("analyticsPage.appointmentsAcrossSelectedPeriod")} title={tr("analyticsPage.appointmentsDay")} />
          <SimpleBarChart data={toEntries(data.distributions?.byDepartment)} description={tr("analyticsPage.operationalVolumeDepartment")} title={tr("analyticsPage.department2")} />
          <SimpleBarChart data={toEntries(data.distributions?.byDoctor)} description={tr("analyticsPage.assignedAppointmentsDoctor")} title={tr("analyticsPage.doctor")} />
          <SimpleBarChart data={toEntries(data.distributions?.byStatus)} description={tr("analyticsPage.lifecycleStatusSplit")} title={tr("analyticsPage.statusDistribution")} />
        </section>
      ) : null}

      {activeTab === "queue" ? (
        <section className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader eyebrow={tr("analyticsPage.metrics")} title={tr("analyticsPage.queueTimingSummary")} />
            <CardContent className="grid gap-4 md:grid-cols-2">
              {Object.entries(data.totals || {}).map(([label, value]) => (
                <div key={label} className="rounded-xl border border-[var(--color-border)] p-4">
                  <p className="text-sm text-[var(--color-foreground-muted)]">{kpiLabel({ key: label, label })}</p>
                  <p className="mt-2 text-2xl font-semibold text-[var(--color-foreground)]">{String(value)}</p>
                </div>
              ))}
            </CardContent>
          </Card>
          <SimpleBarChart data={toEntries(data.trends?.byHour)} description={tr("analyticsPage.patientsServedQueueHour")} title={tr("analyticsPage.queueLengthHour")} />
        </section>
      ) : null}

      {["doctors", "pharmacy", "laboratory", "vaccination", "followUps"].includes(activeTab) ? (
        <section className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader eyebrow={tr("analyticsPage.metrics")} title={tr("analyticsPage.operationalSummary")} />
            <CardContent className="grid gap-4 md:grid-cols-2">
              {Object.entries(data.totals || {}).map(([label, value]) => (
                <div key={label} className="rounded-xl border border-[var(--color-border)] p-4">
                  <p className="text-sm text-[var(--color-foreground-muted)]">{label}</p>
                  <p className="mt-2 text-2xl font-semibold text-[var(--color-foreground)]">{String(value)}</p>
                </div>
              ))}
            </CardContent>
          </Card>
          <SimpleBarChart
            data={toEntries(
              data.distributions?.byDoctor ||
                data.distributions?.mostDispensedMedicines ||
                data.distributions?.byStatus ||
                data.distributions?.byVillage ||
                {},
            )}
            description={tr("analyticsPage.topOperationalBreakdownSelected")}
            title={tr("analyticsPage.primaryDistribution")}
          />
        </section>
      ) : null}

      {activeTab === "village" ? (
        <Card>
          <CardHeader eyebrow={tr("analyticsPage.villageHealth")} title={tr("analyticsPage.villageComparisonTable")} />
          <CardContent>
            <DataTable
              columns={[
                { key: "village", get label() { return tr("analyticsPage.village"); } },
                { key: "registeredPatients", get label() { return tr("analyticsPage.registered"); } },
                { key: "visits", get label() { return tr("analyticsPage.visits"); } },
                { key: "vaccinations", get label() { return tr("analyticsPage.vaccinations"); } },
              ]}
              rows={data.summary || []}
            />
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "disease" ? (
        <section className="grid gap-6 xl:grid-cols-2">
          <SimpleBarChart data={(data.trends?.recordedDiagnosisTrend || []).map((item) => ({ label: item.date, value: item.count }))} description={tr("analyticsPage.recordedDiagnosisCountsOver")} title={tr("analyticsPage.recordedDiagnosisTrend")} />
          <SimpleBarChart data={(data.trends?.byDiagnosis || []).map((item) => ({ label: item.diagnosis, value: typeof item.count === "string" ? Number(item.count.replace(/\D/g, "")) : item.count }))} description={tr("analyticsPage.mostRecordedDiagnosesSuppression")} title={tr("analyticsPage.topDiagnosisCategories")} />
        </section>
      ) : null}

      {activeTab === "dataQuality" ? (
        <Card>
          <CardHeader eyebrow={tr("analyticsPage.dataQuality")} title={tr("analyticsPage.qualityIndicators")} />
          <CardContent>
            <DataTable
              columns={[
                { key: "label", get label() { return tr("analyticsPage.indicator"); } },
                { key: "value", get label() { return tr("analyticsPage.count"); } },
              ]}
              rows={Object.entries(data.indicators || {}).map(([label, value]) => ({ label, value }))}
            />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader eyebrow={tr("analyticsPage.nextActions")} title={tr("analyticsPage.reportExportWorkflows")} />
        <CardContent className="flex flex-wrap gap-3">
          <Link to="/reports">
            <Button size="lg" type="button">{tr("analyticsPage.openReportsWorkspace")}</Button>
          </Link>
          <Link to="/patients">
            <Button size="lg" type="button" variant="secondary">{tr("analyticsPage.openPatientList")}</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
