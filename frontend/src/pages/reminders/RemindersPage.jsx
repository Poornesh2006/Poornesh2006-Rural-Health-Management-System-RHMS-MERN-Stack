import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { FiAlertTriangle, FiCheckCircle, FiClock, FiPlay, FiRefreshCw, FiSend, FiXCircle } from "react-icons/fi";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { DataTable } from "../../components/ui/DataTable";
import { Input, Select } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatCard } from "../../components/ui/StatCard";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { addDays, formatDateTime, todayIso } from "../../utils/care-plan";
import { DeliveryChannelsCard } from "../../components/reminders/DeliveryChannelsCard";
import { tr, codeLabel } from "../../i18n";
import { n } from "../../utils/names";

// Reminder types; labels are getters so they follow the app language.
const TYPE_LABELS = Object.defineProperties(
  {},
  Object.fromEntries(
    ["visit_day_before", "visit_morning", "dose", "refill", "expiry", "missed_visit_patient", "missed_visit_doctor", "health_check", "birthday", "yearly_checkup", "visit_feedback"].map((type) => [
      type,
      { enumerable: true, get: () => tr(`remindersStaff.types.${type}`) },
    ]),
  ),
);

const CHANNEL_LABELS = { get in_app() { return tr("remindersStaff.channelApp"); }, get push() { return tr("remindersStaff.channelPush"); }, sms: "SMS", whatsapp: "WhatsApp", get email() { return tr("remindersStaff.channelEmail"); } };

const STATUS_TONES = { sent: "success", pending: "info", processing: "info", skipped: "neutral", failed: "danger" };

/** Quick "pretend it is…" times for test mode; each triggers a reminder type. */
function presets() {
  const today = todayIso();
  const tomorrow = addDays(today, 1);
  return [
    { get label() { return tr("remindersStaff.today600Pm"); }, get hint() { return tr("remindersStaff.visitTomorrowReminders"); }, value: `${today}T18:00` },
    { get label() { return tr("remindersStaff.today800Pm"); }, get hint() { return tr("remindersStaff.missedVisitCheckNight"); }, value: `${today}T20:00` },
    { get label() { return tr("remindersStaff.tomorrow700Am"); }, get hint() { return tr("remindersStaff.visitTodayReminders"); }, value: `${tomorrow}T07:00` },
    { get label() { return tr("remindersStaff.tomorrow800Am"); }, get hint() { return tr("remindersStaff.morningDoses"); }, value: `${tomorrow}T08:00` },
  ];
}

function describeResult(result) {
  if (!result || result.busy) return "";
  const planned = result.planned.visits + result.planned.doses + result.planned.courses + (result.planned.healthChecks || 0);
  const { sent, skipped, failed, retrying } = result.delivered;
  return tr("remindersStaff.resultSummary", { planned, sent, skipped, failed: failed + retrying, missed: result.visitChecks.missed, attended: result.visitChecks.attended });
}

/**
 * Reminder log and admin tools: what was sent to whom, what was skipped and
 * why, plus "Run check now" and (test mode) time-travel to trigger reminders
 * that would otherwise need hours or a day of waiting.
 */
export function RemindersPage() {
  const location = useLocation();
  const { t } = useTranslation();
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const isAdmin = user?.role === "admin";

  const [stats, setStats] = useState(null);
  const [log, setLog] = useState({ items: [], loading: true });
  const [filters, setFilters] = useState({ status: "", type: "", patientId: "" });
  const [running, setRunning] = useState(false);
  const [asOf, setAsOf] = useState("");
  const [lastResult, setLastResult] = useState(null);

  const load = useCallback(async () => {
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
      const [statsResponse, logResponse] = await Promise.all([
        api.get("/reminders/stats"),
        api.get("/reminders", { params: { ...params, limit: 100 } }),
      ]);
      setStats(statsResponse.data.data);
      setLog({ items: logResponse.data.data.items, loading: false });
    } catch (error) {
      toast.error(getErrorMessage(error, "Couldn't load reminders"));
      setLog((previous) => ({ ...previous, loading: false }));
    }
  }, [filters, toast]);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 15000); // keep the log fresh while testing
    return () => window.clearInterval(timer);
  }, [load]);

  async function run(pretendTime) {
    if (pretendTime) {
      const ok = await confirm({
        get title() { return tr("remindersStaff.runAsLaterTime"); },
        message: tr("remindersStaff.pretendMessage", { when: formatDateTime(pretendTime) }),
        get confirmLabel() { return tr("remindersStaff.runTest"); },
        tone: "primary",
      });
      if (!ok) return;
    }
    setRunning(true);
    try {
      const response = await api.post("/reminders/run", pretendTime ? { asOf: pretendTime } : {});
      setLastResult(response.data.data);
      toast.success(response.data.message);
      await load();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setRunning(false);
    }
  }

  async function retry(id) {
    try {
      await api.post(`/reminders/${id}/retry`);
      toast.success(tr("remindersStaff.reminderQueuedAgain"));
      await load();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  const columns = useMemo(
    () => [
      { key: "dueAt", get label() { return tr("remindersStaff.due"); }, render: (value) => <span className="whitespace-nowrap">{formatDateTime(value)}</span> },
      {
        key: "type",
        get label() { return tr("remindersStaff.reminder"); },
        render: (value, row) => (
          <div>
            <p className="font-medium text-fg">{TYPE_LABELS[value] || value}</p>
            <p className="max-w-xs truncate text-xs text-fg-muted" title={row.preview?.message}>
              {row.preview?.title}
            </p>
          </div>
        ),
      },
      {
        key: "patientName",
        get label() { return tr("remindersStaff.patient"); },
        render: (value, row) => (
          <div>
            <p className="text-fg">{n(value) || "—"}</p>
            <p className="text-xs text-fg-muted">
              {row.patientId}
              {row.audience === "staff" ? " · to doctor" : ""}
            </p>
          </div>
        ),
      },
      {
        key: "status",
        get label() { return tr("remindersStaff.status"); },
        render: (value, row) => (
          <div className="space-y-1">
            <div className="flex flex-wrap gap-1">
              <Badge tone={STATUS_TONES[value]}>{codeLabel(value)}</Badge>
              {row.simulated ? <Badge tone="warning">{tr("remindersStaff.test")}</Badge> : null}
            </div>
            {row.skipReason || row.lastError ? <p className="max-w-[14rem] text-xs text-fg-muted">{row.skipReason || row.lastError}</p> : null}
            {row.deliveries?.length ? (
              <p className="max-w-[14rem] text-xs text-fg-muted">
                {row.deliveries
                  .map((item) => `${item.recipient?.startsWith("family:") ? tr("remindersStaff.familyCopy") : ""}${CHANNEL_LABELS[item.channel] || item.channel} ${item.status}`)
                  .join(" · ")}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        key: "_id",
        label: "",
        hideOnMobile: !isAdmin,
        render: (value, row) =>
          isAdmin && row.status === "failed" ? (
            <Button onClick={() => retry(value)} size="sm" variant="secondary">
              {tr("remindersStaff.retry")}
            </Button>
          ) : null,
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isAdmin],
  );

  const counts = stats?.statusCounts || {};

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          isAdmin ? (
            <Button loading={running && !asOf} onClick={() => run()}>
              <FiPlay aria-hidden="true" size={16} />
              {tr("remindersStaff.runCheckNow")}
            </Button>
          ) : null
        }
        breadcrumbs={getBreadcrumbs(location.pathname, t)}
        description={
          stats
            ? tr("remindersStaff.engineInfo", { seconds: stats.tickSeconds, timezone: stats.timezone })
            : tr("remindersStaff.visitDoseRefillExpiry")
        }
        title={tr("remindersStaff.reminders")}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard icon={FiSend} label={tr("remindersStaff.sentToday")} value={stats?.sentToday ?? "—"} />
        <StatCard icon={FiClock} label={tr("remindersStaff.waitingSend")} value={stats ? (counts.pending || 0) + (counts.processing || 0) : "—"} />
        <StatCard icon={FiXCircle} label={tr("remindersStaff.failed")} value={stats ? counts.failed || 0 : "—"} />
        <StatCard icon={FiCheckCircle} label={tr("remindersStaff.upcomingDoses")} value={stats?.upcomingDoses ?? "—"} />
        <StatCard icon={FiAlertTriangle} label={tr("remindersStaff.scheduledVisits")} value={stats?.scheduledVisits ?? "—"} />
      </div>

      {isAdmin && stats?.testMode ? (
        <Card>
          <CardHeader
            description={tr("remindersStaff.pretendItLaterTime")}
            title={
              <span className="flex items-center gap-2">
                {tr("remindersStaff.testTools")} <Badge tone="warning">{tr("remindersStaff.testMode")}</Badge>
              </span>
            }
          />
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {presets().map((preset) => (
                <Button key={preset.value} disabled={running} onClick={() => run(preset.value)} size="sm" title={preset.hint} variant="secondary">
                  {preset.label}
                  <span className="hidden text-xs font-normal text-fg-muted sm:inline">· {preset.hint}</span>
                </Button>
              ))}
            </div>
            <form
              className="flex flex-col gap-2 sm:flex-row sm:items-end"
              onSubmit={(event) => {
                event.preventDefault();
                if (asOf) run(asOf);
              }}
            >
              <Input label={tr("remindersStaff.pickTime")} onChange={(event) => setAsOf(event.target.value)} type="datetime-local" value={asOf} wrapperClassName="sm:w-64" />
              <Button disabled={!asOf} loading={running && Boolean(asOf)} type="submit" variant="secondary">
                {tr("remindersStaff.runAsTime")}
              </Button>
            </form>
            {lastResult ? (
              <p className="rounded-lg bg-surface-muted p-3 text-sm text-fg-secondary" role="status">
                {tr("remindersStaff.lastRun", { run: lastResult.simulated ? tr("remindersStaff.testRun") : tr("remindersStaff.run"), when: formatDateTime(lastResult.asOf), summary: describeResult(lastResult) })}
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {isAdmin ? <DeliveryChannelsCard refreshKey={lastResult} /> : null}

      <Card>
        <CardHeader
          action={
            <Button aria-label={tr("remindersStaff.refresh")} onClick={load} size="sm" variant="ghost">
              <FiRefreshCw aria-hidden="true" size={14} />
            </Button>
          }
          title={tr("remindersStaff.reminderLog")}
        />
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Select label={tr("remindersStaff.status")} onChange={(event) => setFilters((f) => ({ ...f, status: event.target.value }))} value={filters.status}>
              <option value="">{tr("remindersStaff.allStatuses")}</option>
              {["sent", "pending", "skipped", "failed"].map((status) => (
                <option key={status} value={status}>
                  {codeLabel(status)}
                </option>
              ))}
            </Select>
            <Select label={tr("remindersStaff.type")} onChange={(event) => setFilters((f) => ({ ...f, type: event.target.value }))} value={filters.type}>
              <option value="">{tr("remindersStaff.allTypes")}</option>
              {Object.entries(TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            <Input
              label={tr("remindersStaff.patientId")}
              onChange={(event) => setFilters((f) => ({ ...f, patientId: event.target.value }))}
              placeholder={tr("remindersStaff.rphcPat")}
              value={filters.patientId}
            />
          </div>
          <DataTable
            caption={tr("remindersStaff.reminderLog")}
            columns={columns}
            emptyDescription={tr("remindersStaff.emptyLog")}
            emptyTitle={tr("remindersStaff.noRemindersYet")}
            loading={log.loading}
            rows={log.items}
          />
        </CardContent>
      </Card>
    </div>
  );
}
