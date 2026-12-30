import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { api } from "../../services/api";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { Select } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { LoadingBlock } from "../../components/ui/Spinner";
import { getErrorMessage } from "../../components/ui/Toast";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { addDays, todayIso } from "../../utils/care-plan";
import { clock, shortDay } from "../../utils/time-slots";
import { n } from "../../utils/names";

const statusTone = (status) =>
  status === "completed" ? "success" : ["cancelled", "missed"].includes(status) ? "danger" : status === "scheduled" ? "neutral" : "info";

/** Monday of the week that contains isoDate. */
function weekStart(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 0 = Sunday
  return addDays(isoDate, weekday === 0 ? -6 : 1 - weekday);
}

/**
 * Appointment calendar: one week at a time, a column per day with each
 * booking in time order. Filter by doctor; move a week back or forward.
 */
export function CalendarPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const today = todayIso();
  const [monday, setMonday] = useState(() => weekStart(today));
  const [doctorId, setDoctorId] = useState("");
  const [doctors, setDoctors] = useState([]);
  const [items, setItems] = useState([]);
  const [state, setState] = useState({ loading: true, error: "" });
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(monday, index)), [monday]);

  useEffect(() => {
    api.get("/doctor-schedules/doctors").then((response) => setDoctors(response.data.data)).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true, error: "" });
    api
      .get("/appointments/calendar", { params: { from: days[0], to: days[6], doctorId: doctorId || undefined } })
      .then((response) => !cancelled && (setItems(response.data.data), setState({ loading: false, error: "" })))
      .catch((error) => !cancelled && setState({ loading: false, error: getErrorMessage(error) }));
    return () => {
      cancelled = true;
    };
  }, [days, doctorId]);

  const byDay = useMemo(() => {
    const map = new Map(days.map((day) => [day, []]));
    for (const item of items) map.get(item.date)?.push(item);
    return map;
  }, [days, items]);
  const statusLabel = (value) => t(`myAppointments.status.${value}`, { defaultValue: String(value || "").replaceAll("_", " ") });

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <Link to="/appointments">
            <Button asChild size="lg">
              {t("calendar.bookAppointment")}
            </Button>
          </Link>
        }
        breadcrumbs={getBreadcrumbs(location.pathname)}
        description={t("calendar.description")}
        title={t("calendar.title")}
      />

      <Card>
        <CardHeader
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button aria-label={t("calendar.previousWeek")} onClick={() => setMonday(addDays(monday, -7))} size="sm" variant="secondary">
                <FiChevronLeft aria-hidden="true" />
              </Button>
              <Button disabled={monday === weekStart(today)} onClick={() => setMonday(weekStart(today))} size="sm" variant="secondary">
                {t("calendar.thisWeek")}
              </Button>
              <Button aria-label={t("calendar.nextWeek")} onClick={() => setMonday(addDays(monday, 7))} size="sm" variant="secondary">
                <FiChevronRight aria-hidden="true" />
              </Button>
            </div>
          }
          description={t("calendar.count", { count: items.length })}
          title={t("calendar.weekOf", { from: shortDay(days[0]), to: shortDay(days[6]) })}
        />
        <CardContent className="space-y-4">
          <div className="max-w-xs">
            <Select label={t("calendar.doctor")} onChange={(event) => setDoctorId(event.target.value)} value={doctorId}>
              <option value="">{t("calendar.allDoctors")}</option>
              {doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {n(doctor.name)}
                </option>
              ))}
            </Select>
          </div>

          {state.loading ? (
            <LoadingBlock label={t("common.loading")} />
          ) : state.error ? (
            <p className="text-sm text-danger" role="alert">
              {state.error}
            </p>
          ) : items.length === 0 ? (
            <EmptyState description={t("calendar.emptyHint")} title={t("calendar.empty")} />
          ) : (
            <div className="grid gap-3 md:grid-cols-7">
              {days.map((day) => (
                <section
                  aria-label={shortDay(day)}
                  className={`min-h-24 rounded-xl border p-2 ${day === today ? "border-primary bg-primary-soft" : "border-[var(--color-border)]"}`}
                  key={day}
                >
                  <h3 className="mb-2 flex items-center justify-between text-sm font-semibold text-fg">
                    {shortDay(day)}
                    <span className="text-xs font-normal text-fg-muted">{byDay.get(day).length || ""}</span>
                  </h3>
                  <ul className="space-y-1.5">
                    {byDay.get(day).map((item) => (
                      <li className="rounded-lg bg-[var(--color-surface-elevated)] p-2 text-xs" key={item.id}>
                        <p className="font-semibold text-fg">{clock(item.startTime)}</p>
                        <Link className="tap flex items-center truncate text-primary hover:underline" title={item.reason} to={`/patients/${item.patientId}`}>
                          {n(item.patientName) || item.patientId}
                        </Link>
                        {!doctorId ? <p className="truncate text-fg-muted">{n(item.doctorName)}</p> : null}
                        <Badge className="mt-1" tone={statusTone(item.status)}>
                          {statusLabel(item.status)}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
