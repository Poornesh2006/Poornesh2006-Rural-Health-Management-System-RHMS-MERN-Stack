import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { FiAlertTriangle, FiCalendar, FiPhone, FiRefreshCw, FiRepeat, FiUsers, FiXCircle } from "react-icons/fi";
import { NextVisitDialog } from "../../components/care-plan/NextVisitDialog";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { EmptyState, ErrorState } from "../../components/ui/EmptyState";
import { Select } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { LoadingBlock } from "../../components/ui/Spinner";
import { StatCard } from "../../components/ui/StatCard";
import { getErrorMessage } from "../../components/ui/Toast";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { formatDate, formatDateTime, formatTime, relativeDay } from "../../utils/care-plan";
import { currentLocale } from "../../i18n";

const REFRESH_MS = 60 * 1000;

const STATUS_TONES = {
  completed: "success",
  in_consultation: "brand",
  called: "brand",
  waiting: "warning",
  checked_in: "warning",
  confirmed: "info",
  scheduled: "info",
  missed: "danger",
  cancelled: "neutral",
  rescheduled: "neutral",
};

/** "12:30" -> "12:30 pm" */
function clock(time) {
  if (!time) return "";
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(Date.UTC(2000, 0, 1, hours, minutes)).toLocaleTimeString(currentLocale(), { timeZone: "UTC", hour: "numeric", minute: "2-digit" });
}

function PatientLine({ patient }) {
  const facts = [patient.age != null ? `${patient.age} y` : "", patient.gender ? patient.gender.charAt(0).toUpperCase() : "", patient.village].filter(Boolean);
  return (
    <div className="min-w-0">
      <Link className="font-medium text-fg hover:text-primary hover:underline" to={`/patients/${patient.id}`}>
        {patient.name}
      </Link>
      <p className="truncate text-xs text-fg-muted">
        {patient.id}
        {facts.length ? ` · ${facts.join(" · ")}` : ""}
      </p>
    </div>
  );
}

function CallButton({ phone, label }) {
  if (!phone) return null;
  return (
    <a aria-label={`${label} ${phone}`} className="tap inline-flex" href={`tel:${phone}`}>
      <Button asChild size="sm" variant="outline">
        <FiPhone aria-hidden="true" size={14} />
        {label}
      </Button>
    </a>
  );
}

function Section({ title, description, count, children }) {
  return (
    <Card className="min-w-0">
      <CardHeader
        description={description}
        title={
          <span className="flex items-center gap-2">
            {title}
            {count ? <Badge tone="neutral">{count}</Badge> : null}
          </span>
        }
      />
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/**
 * The doctor's day: today's appointments, follow-ups for the next week,
 * missed visits to chase (call / rebook) and patients missing medicine doses.
 * Doctors see their own patients by default; admins can pick a doctor.
 */
export function DoctorDayPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [filters, setFilters] = useState({ scope: isAdmin ? "all" : "mine", doctorId: "" });
  const [data, setData] = useState(null);
  const [state, setState] = useState({ loading: true, error: "" });
  const [rebook, setRebook] = useState(null); // missed row being rebooked

  const load = useCallback(
    async ({ quiet = false } = {}) => {
      if (!quiet) setState((current) => ({ ...current, loading: true }));
      try {
        const params = { scope: filters.scope };
        if (filters.scope === "mine" && filters.doctorId) params.doctorId = filters.doctorId;
        const response = await api.get("/dashboard/doctor", { params });
        setData(response.data.data);
        setState({ loading: false, error: "" });
      } catch (error) {
        setState({ loading: false, error: getErrorMessage(error) });
      }
    },
    [filters],
  );

  useEffect(() => {
    load();
    const timer = window.setInterval(() => load({ quiet: true }), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const stats = data?.stats;
  const showDoctor = data?.scope === "all";
  const firstName = user?.fullName?.replace(/^Dr\.?\s*/i, "").split(" ")[0];

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <div className="flex flex-wrap items-end gap-2">
            <Select
              aria-label={t("doctorDashboard.showing")}
              onChange={(event) => setFilters((current) => ({ ...current, scope: event.target.value }))}
              value={filters.scope}
              wrapperClassName="w-44"
            >
              <option value="mine">{isAdmin ? t("doctorDashboard.oneDoctor") : t("doctorDashboard.myPatients")}</option>
              <option value="all">{t("doctorDashboard.wholeClinic")}</option>
            </Select>
            {isAdmin && filters.scope === "mine" ? (
              <Select
                aria-label={t("doctorDashboard.doctor")}
                onChange={(event) => setFilters((current) => ({ ...current, doctorId: event.target.value }))}
                value={filters.doctorId}
                wrapperClassName="w-48"
              >
                <option value="">{t("doctorDashboard.chooseDoctor")}</option>
                {(data?.doctors || []).map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name}
                  </option>
                ))}
              </Select>
            ) : null}
            <Button aria-label={t("doctorDashboard.refresh")} loading={state.loading && Boolean(data)} onClick={() => load()} variant="ghost">
              <FiRefreshCw aria-hidden="true" size={16} />
            </Button>
          </div>
        }
        breadcrumbs={getBreadcrumbs(location.pathname, t)}
        description={
          data
            ? `${formatDate(data.today)} · ${data.doctor ? data.doctor.name : t("doctorDashboard.wholeClinic")}`
            : t("doctorDashboard.description")
        }
        title={!isAdmin && firstName ? t("doctorDashboard.greeting", { name: firstName }) : t("doctorDashboard.title")}
      />

      {state.error ? <ErrorState description={state.error} onRetry={() => load()} /> : null}
      {!data && state.loading ? <LoadingBlock /> : null}

      {data ? (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard detail={t("doctorDashboard.doneOf", { done: stats.todayDone, total: stats.todayTotal })} icon={FiUsers} label={t("doctorDashboard.stillToSee")} value={stats.todayRemaining} />
            <StatCard icon={FiCalendar} label={t("doctorDashboard.followUps7")} value={stats.followUps} />
            <StatCard icon={FiXCircle} label={t("doctorDashboard.missedVisits")} value={stats.missed} />
            <StatCard icon={FiAlertTriangle} label={t("doctorDashboard.missingDoses")} value={stats.missedDosePatients} />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
            <Section count={data.appointments.length} description={t("doctorDashboard.todayHint")} title={t("doctorDashboard.today")}>
              {data.appointments.length ? (
                <ul className="divide-y divide-line">
                  {data.appointments.map((item) => (
                    <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                      <span className="w-20 shrink-0 font-semibold tabular-nums text-fg">{clock(item.startTime)}</span>
                      <div className="min-w-[10rem] flex-1">
                        <PatientLine patient={item.patient} />
                        <p className="text-sm text-fg-secondary">
                          {item.reason}
                          {showDoctor && item.doctorName ? <span className="text-fg-muted"> · {item.doctorName}</span> : null}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        {item.priority !== "normal" ? <Badge tone="warning">{t(`doctorDashboard.priority.${item.priority}`, { defaultValue: item.priority })}</Badge> : null}
                        <Badge tone={STATUS_TONES[item.status] || "neutral"}>{t(`doctorDashboard.status.${item.status}`, { defaultValue: item.status })}</Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact description={t("doctorDashboard.noneTodayHint")} title={t("doctorDashboard.noneToday")} />
              )}
            </Section>

            <Section count={data.followUps.length} description={t("doctorDashboard.followUpsHint")} title={t("doctorDashboard.followUps")}>
              {data.followUps.length ? (
                <ul className="divide-y divide-line">
                  {data.followUps.map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <PatientLine patient={item.patient} />
                        {item.reason ? <p className="text-sm text-fg-secondary">{item.reason}</p> : null}
                      </div>
                      <div className="shrink-0 text-right text-sm">
                        <p className="font-medium text-fg">{relativeDay(item.scheduledAt)}</p>
                        <p className="text-xs text-fg-muted">{formatTime(item.scheduledAt)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact description={t("doctorDashboard.noFollowUpsHint")} title={t("doctorDashboard.noFollowUps")} />
              )}
            </Section>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Section count={data.missed.length} description={t("doctorDashboard.missedHint")} title={t("doctorDashboard.missedVisits")}>
              {data.missed.length ? (
                <ul className="divide-y divide-line">
                  {data.missed.map((item) => (
                    <li key={item.key} className="space-y-2 py-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <PatientLine patient={item.patient} />
                        <Badge tone="danger">{item.kind === "follow_up" ? t("doctorDashboard.missedFollowUp") : t("doctorDashboard.missedAppointment")}</Badge>
                      </div>
                      <p className="text-sm text-fg-secondary">
                        {formatDateTime(item.at)} ({relativeDay(item.at)}){item.reason ? ` · ${item.reason}` : ""}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <CallButton label={t("doctorDashboard.call")} phone={item.patient.phone} />
                        <Button onClick={() => setRebook(item)} size="sm" variant="secondary">
                          <FiRepeat aria-hidden="true" size={14} />
                          {t("doctorDashboard.rebook")}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact description={t("doctorDashboard.noMissedHint")} title={t("doctorDashboard.noMissed")} />
              )}
            </Section>

            <Section count={data.missedDoses.length} description={t("doctorDashboard.dosesHint")} title={t("doctorDashboard.missingDoses")}>
              {data.missedDoses.length ? (
                <ul className="divide-y divide-line">
                  {data.missedDoses.map((item) => (
                    <li key={item.patient.id} className="space-y-2 py-3">
                      <div className="flex items-start justify-between gap-3">
                        <PatientLine patient={item.patient} />
                        <div className="shrink-0 text-right">
                          <Badge tone="danger">{t("doctorDashboard.missedCount", { count: item.missedCount })}</Badge>
                          {item.adherence?.percent != null ? (
                            <p className={`mt-1 text-xs ${item.adherence.percent < 80 ? "text-danger" : "text-fg-muted"}`}>
                              {t("doctorDashboard.adherence", { percent: item.adherence.percent })}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <p className="text-sm text-fg-secondary">
                        {item.medicines.join(", ")} · {t("doctorDashboard.lastMissed", { when: formatDateTime(item.lastMissedAt) })}
                      </p>
                      <CallButton label={t("doctorDashboard.call")} phone={item.patient.phone} />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact description={t("doctorDashboard.noDosesHint")} title={t("doctorDashboard.noDoses")} />
              )}
            </Section>
          </div>

          <p className="text-xs text-fg-muted">{t("doctorDashboard.updated", { time: formatTime(data.generatedAt) })}</p>
        </>
      ) : null}

      <NextVisitDialog
        current={null}
        onClose={() => setRebook(null)}
        onSaved={() => load({ quiet: true })}
        open={Boolean(rebook)}
        patientId={rebook?.patient.id}
      />
    </div>
  );
}
