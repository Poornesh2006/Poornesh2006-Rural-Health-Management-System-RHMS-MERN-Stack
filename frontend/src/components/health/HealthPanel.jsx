import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiAlertTriangle, FiEdit2, FiPlus, FiTrash2 } from "react-icons/fi";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { useConfirm } from "../ui/ConfirmDialog";
import { EmptyState, ErrorState } from "../ui/EmptyState";
import { LoadingBlock } from "../ui/Spinner";
import { Tabs } from "../ui/Tabs";
import { getErrorMessage, useToast } from "../ui/Toast";
import { api } from "../../services/api";
import { HealthChart } from "./HealthChart";
import { ReadingDialog } from "./ReadingDialog";
import { TrackingPlanDialog } from "./TrackingPlanDialog";
import {
  METRICS,
  METRIC_ICONS,
  RANGES,
  RANGE_DAYS,
  STATUS_TONE,
  UNITS,
  adviceFor,
  contextLabel,
  describePlanItem,
  formatAverage,
  formatReading,
  formatWhen,
  metricLabel,
  statusLabel,
} from "./health-utils";
import { n } from "../../utils/names";

const LIST_STEP = 15;

/**
 * Health readings for one patient: a tile per measurement (latest value),
 * a chart for the chosen one over a week / month / 3 months, gentle advice
 * when a reading is outside the usual range, the doctor's tracking plan,
 * and the list of readings.
 *
 * Used by the patient app (basePath "/me") and the doctor's patient page
 * (basePath "/patients/<id>", `staff`), which can also set the plan.
 */
export function HealthPanel({ basePath, staff = false, canEditPlan = false, patientId }) {
  const { t } = useTranslation();
  const toast = useToast();
  const confirm = useConfirm();
  const [range, setRange] = useState("week");
  const [metric, setMetric] = useState(null);
  const [data, setData] = useState(null);
  const [state, setState] = useState({ loading: true, error: "" });
  const [dialog, setDialog] = useState("");
  const [shown, setShown] = useState(LIST_STEP);

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const response = await api.get(`${basePath}/health`, { params: { range } });
      setData(response.data.data);
      setState({ loading: false, error: "" });
    } catch (error) {
      setState({ loading: false, error: getErrorMessage(error) });
    }
  }, [basePath, range]);

  useEffect(() => {
    load();
  }, [load]);

  // Start on the first measurement that has readings (BP if none).
  const summary = data?.summary || {};
  const selected = metric || METRICS.find((key) => summary[key]) || "bp";
  const readings = (data?.items || []).filter((item) => item.metric === selected);
  const latest = summary[selected]?.latest;
  const plan = data?.plan;

  async function remove(reading) {
    const ok = await confirm({
      title: t("health.list.removeTitle"),
      message: t("health.list.removeMessage", { value: `${formatReading(reading)} ${UNITS[reading.metric]}`, when: formatWhen(reading.takenAt) }),
      confirmLabel: t("health.list.remove"),
    });
    if (!ok) return;
    try {
      await api.delete(`${basePath}/health/readings/${reading.id}`);
      toast.success(t("health.list.removed"));
      load();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function stopPlan() {
    const ok = await confirm({ title: t("health.plan.stopTitle"), message: t("health.plan.stopMessage"), confirmLabel: t("health.plan.stop") });
    if (!ok) return;
    try {
      await api.post(`/patients/${patientId}/health/plan/stop`);
      toast.success(t("health.plan.stopped"));
      load();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  if (state.loading && !data) return <LoadingBlock />;
  if (state.error && !data) return <ErrorState description={state.error} onRetry={load} />;

  return (
    <div className="space-y-6">
      {/* Latest value of each measurement; tap one to see its chart. */}
      <Card>
        <CardHeader
          action={
            <Button onClick={() => setDialog("reading")} size="sm">
              <FiPlus aria-hidden="true" /> {staff ? t("health.addClinicReading") : t("health.addReading")}
            </Button>
          }
          description={staff ? t("health.staffIntro") : t("health.intro")}
          title={t("health.latestTitle")}
        />
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5" role="group" aria-label={t("health.chooseMeasure")}>
            {METRICS.map((key) => {
              const Icon = METRIC_ICONS[key];
              const last = summary[key]?.latest;
              const active = key === selected;
              return (
                <button
                  aria-pressed={active}
                  className={`flex min-w-0 flex-col gap-1 rounded-xl border p-3 text-left transition-colors ${active ? "border-primary bg-primary-soft" : "border-line hover:bg-surface-hover"}`}
                  key={key}
                  onClick={() => {
                    setMetric(key);
                    setShown(LIST_STEP);
                  }}
                  type="button"
                >
                  <span className="flex items-center gap-2 text-sm font-medium text-fg-secondary">
                    <Icon aria-hidden="true" className="shrink-0 text-primary" size={16} />
                    <span className="truncate">{metricLabel(key)}</span>
                  </span>
                  <span className="text-xl font-semibold text-fg">
                    {last ? formatReading(last) : "—"} {last ? <span className="text-xs font-normal text-fg-muted">{UNITS[key]}</span> : null}
                  </span>
                  {last ? (
                    <Badge className="self-start" tone={STATUS_TONE[last.status]}>
                      {statusLabel(last.status)}
                    </Badge>
                  ) : (
                    <span className="text-xs text-fg-muted">{t("health.noReadingYet")}</span>
                  )}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Gentle note about the latest reading when it is outside the usual range. */}
      {latest && latest.status !== "normal" ? (
        <div className={`flex gap-3 rounded-xl border p-4 ${latest.status === "urgent" ? "border-danger/40 bg-danger-soft" : "border-warning/40 bg-warning-soft"}`} role="status">
          <FiAlertTriangle aria-hidden="true" className={`mt-0.5 shrink-0 ${latest.status === "urgent" ? "text-danger" : "text-warning"}`} size={18} />
          <div className="space-y-1 text-sm">
            <p className="font-semibold text-fg">
              {t("health.latestWas", { metric: metricLabel(selected), value: `${formatReading(latest)} ${UNITS[selected]}`, status: statusLabel(latest.status) })}
            </p>
            <p className="text-fg">{staff ? t("health.staffAdvice") : adviceFor(latest)}</p>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title={t("health.chartTitle", { metric: metricLabel(selected) })} />
          <CardContent className="space-y-4">
            <Tabs
              ariaLabel={t("health.period")}
              items={RANGES.map((value) => ({ value, label: t(`health.ranges.${value}`) }))}
              onChange={(value) => {
                setRange(value);
                setShown(LIST_STEP);
              }}
              value={range}
            />
            {readings.length ? (
              <>
                <HealthChart days={RANGE_DAYS[data.range]} from={data.from} metric={selected} ranges={data.ranges} readings={readings} />
                <dl className="grid grid-cols-3 gap-3 text-sm">
                  <div className="rounded-lg bg-surface-muted p-3">
                    <dt className="text-fg-muted">{t("health.average")}</dt>
                    <dd className="mt-1 font-semibold text-fg">{formatAverage(selected, summary[selected]?.average)}</dd>
                  </div>
                  <div className="rounded-lg bg-surface-muted p-3">
                    <dt className="text-fg-muted">{t("health.readings")}</dt>
                    <dd className="mt-1 font-semibold text-fg">{summary[selected]?.count || 0}</dd>
                  </div>
                  <div className="rounded-lg bg-surface-muted p-3">
                    <dt className="text-fg-muted">{t("health.outside")}</dt>
                    <dd className={`mt-1 font-semibold ${summary[selected]?.outOfRange ? "text-warning" : "text-fg"}`}>{summary[selected]?.outOfRange || 0}</dd>
                  </div>
                </dl>
              </>
            ) : (
              <EmptyState
                action={
                  <Button onClick={() => setDialog("reading")} size="sm" variant="outline">
                    <FiPlus aria-hidden="true" /> {t("health.addReading")}
                  </Button>
                }
                compact
                description={t("health.emptyDescription")}
                title={t("health.empty", { metric: metricLabel(selected) })}
              />
            )}
          </CardContent>
        </Card>

        {/* The doctor's tracking plan */}
        <Card className="self-start">
          <CardHeader
            action={
              canEditPlan ? (
                <Button onClick={() => setDialog("plan")} size="sm" variant="outline">
                  <FiEdit2 aria-hidden="true" /> {plan ? t("health.plan.edit") : t("health.plan.set")}
                </Button>
              ) : null
            }
            title={staff ? t("health.plan.staffTitle") : t("health.plan.title")}
          />
          <CardContent className="space-y-3">
            {plan ? (
              <>
                <ul className="space-y-2">
                  {plan.items.map((item) => {
                    const Icon = METRIC_ICONS[item.metric];
                    return (
                      <li className="flex gap-3 rounded-lg border border-line p-3" key={`${item.metric}-${item.context || ""}`}>
                        <Icon aria-hidden="true" className="mt-0.5 shrink-0 text-primary" size={16} />
                        <div className="min-w-0 text-sm">
                          <p className="font-medium text-fg">
                            {metricLabel(item.metric)}
                            {item.metric === "sugar" && item.context ? ` · ${contextLabel(item.context)}` : ""}
                          </p>
                          <p className="text-fg-secondary">{describePlanItem(item)}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {plan.note ? <p className="rounded-lg bg-surface-muted p-3 text-sm text-fg">{plan.note}</p> : null}
                <p className="text-xs text-fg-muted">
                  {t("health.plan.setBy", { name: n(plan.setByName) || t("health.plan.doctor") })} · {staff ? t("health.plan.remindersNoteStaff") : t("health.plan.remindersNote")}
                </p>
                {canEditPlan ? (
                  <Button onClick={stopPlan} size="sm" variant="ghost">
                    {t("health.plan.stop")}
                  </Button>
                ) : null}
              </>
            ) : (
              <p className="text-sm text-fg-muted">{staff ? t("health.plan.noneStaff") : t("health.plan.none")}</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Readings list (newest first) */}
      {readings.length ? (
        <Card>
          <CardHeader title={t("health.list.title", { metric: metricLabel(selected) })} />
          <CardContent>
            <ul className="divide-y divide-line">
              {readings.slice(0, shown).map((reading) => (
                <li className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3" key={reading.id}>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-fg">
                      {formatReading(reading)} <span className="text-sm font-normal text-fg-muted">{UNITS[reading.metric]}</span>
                      {reading.context ? <span className="ml-2 text-sm font-normal text-fg-secondary">{contextLabel(reading.context)}</span> : null}
                    </p>
                    <p className="text-xs text-fg-muted">
                      {formatWhen(reading.takenAt)}
                      {reading.source === "staff" ? ` · ${t("health.list.atClinic", { name: n(reading.enteredByName) })}` : ""}
                      {reading.source === "family" ? ` · ${t("health.list.byFamily", { name: n(reading.enteredByName) })}` : ""}
                    </p>
                    {reading.note ? <p className="mt-1 text-sm text-fg-secondary">{reading.note}</p> : null}
                  </div>
                  <Badge tone={STATUS_TONE[reading.status]}>{statusLabel(reading.status)}</Badge>
                  {reading.canDelete ? (
                    <Button aria-label={t("health.list.remove")} onClick={() => remove(reading)} size="icon" variant="ghost">
                      <FiTrash2 aria-hidden="true" />
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
            {readings.length > shown ? (
              <Button className="mt-3" onClick={() => setShown((count) => count + LIST_STEP)} size="sm" variant="outline">
                {t("health.list.showMore", { count: readings.length - shown })}
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {dialog === "reading" ? (
        <ReadingDialog endpoint={`${basePath}/health/readings`} initialMetric={selected} onClose={() => setDialog("")} onSaved={load} open />
      ) : null}
      {dialog === "plan" ? (
        <TrackingPlanDialog
          onClose={() => setDialog("")}
          onSaved={() => {
            setDialog("");
            load();
          }}
          open
          patientId={patientId}
          plan={plan}
        />
      ) : null}
    </div>
  );
}
