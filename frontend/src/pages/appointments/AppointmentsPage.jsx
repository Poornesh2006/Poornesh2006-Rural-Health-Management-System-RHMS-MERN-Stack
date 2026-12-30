import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { FiCalendar, FiPlus, FiSearch, FiX } from "react-icons/fi";
import { api } from "../../services/api";
import { BookAppointmentDialog } from "../../components/appointments/BookAppointmentDialog";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { DataTable } from "../../components/ui/DataTable";
import { Input, Select } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { Pagination } from "../../components/ui/Pagination";
import { StatCard } from "../../components/ui/StatCard";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { offlineDb } from "../../services/offline-db";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { todayIso } from "../../utils/care-plan";
import { clock, shortDay } from "../../utils/time-slots";
import { n } from "../../utils/names";
import { departmentName } from "../../utils/doctors";

const PAGE_SIZE = 15;
const STATUSES = ["scheduled", "confirmed", "checked_in", "waiting", "called", "in_consultation", "completed", "cancelled", "missed", "rescheduled"];
const CANCELLABLE = ["scheduled", "confirmed", "checked_in", "waiting"];
const EMPTY_FILTERS = { search: "", from: "", to: "", doctorId: "", status: "" };

const statusTone = (status) =>
  status === "completed" ? "success" : ["cancelled", "missed"].includes(status) ? "danger" : status === "scheduled" ? "neutral" : "info";

/**
 * Staff appointment list: filter by date range, doctor and status, search by
 * patient, book with the slot picker, and confirm / check in / cancel.
 * The last loaded page is cached for offline viewing.
 */
export function AppointmentsPage() {
  const { t } = useTranslation();
  const statusLabel = (value) => t(`myAppointments.status.${value}`, { defaultValue: String(value || "").replaceAll("_", " ") });
  const priorityLabel = (value) => t(`booking.priorities.${value}`, { defaultValue: String(value || "").replaceAll("_", " ") });
  const location = useLocation();
  const toast = useToast();
  const confirm = useConfirm();
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS, from: todayIso() });
  const [search, setSearch] = useState(""); // debounced copy of filters.search
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [doctors, setDoctors] = useState([]);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [busyId, setBusyId] = useState("");

  // Wait for typing to pause before searching.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search.trim()), 350);
    return () => clearTimeout(timer);
  }, [filters.search]);

  // Any filter change goes back to page 1.
  useEffect(() => setPage(1), [search, filters.from, filters.to, filters.doctorId, filters.status]);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get("/appointments", {
        params: {
          page,
          limit: PAGE_SIZE,
          search: search || undefined,
          from: filters.from || undefined,
          to: filters.to || undefined,
          doctorId: filters.doctorId || undefined,
          status: filters.status || undefined,
          sortBy: "appointmentDate",
          sortOrder: "asc",
        },
      });
      const { items, pagination } = response.data.data;
      setData({ items, total: pagination.total });
      setOffline(false);
      await offlineDb.set("cachedQueue", "appointments", items);
    } catch {
      // Offline (or server down): show the last list we saw.
      const cached = (await offlineDb.get("cachedQueue", "appointments")) || [];
      setData({ items: cached, total: 0 });
      setOffline(true);
    } finally {
      setLoading(false);
    }
  }, [page, search, filters.from, filters.to, filters.doctorId, filters.status]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  useEffect(() => {
    api
      .get("/doctor-schedules/doctors")
      .then((response) => setDoctors(response.data.data))
      .catch(() => setDoctors([]));
  }, []);

  const setFilter = (key) => (event) => setFilters((current) => ({ ...current, [key]: event.target.value }));
  const hasFilters = Object.entries(filters).some(([key, value]) => value && !(key === "from" && value === todayIso()));

  async function runAction(row, action) {
    if (action === "cancel") {
      const ok = await confirm({
        title: t("appointmentsStaff.cancelTitle"),
        message: t("appointmentsStaff.cancelMessage", { patient: n(row.patientName) || row.patientId, doctor: n(row.doctorName) || t("appointmentsStaff.theDoctor"), day: shortDay(row.appointmentDate.slice(0, 10)), time: clock(row.startTime) }),
        confirmLabel: t("appointmentsStaff.cancelConfirm"),
        cancelLabel: t("appointmentsStaff.keep"),
        tone: "danger",
      });
      if (!ok) return;
    }
    setBusyId(row._id);
    try {
      const path = { confirm: "confirm", checkIn: "check-in", cancel: "cancel" }[action];
      await api.post(`/appointments/${row._id}/${path}`, action === "cancel" ? { reason: "Cancelled at the front desk" /* stored for staff, not translated */ } : {});
      toast.success(
        { confirm: t("appointmentsStaff.confirmed"), checkIn: t("appointmentsStaff.checkedIn", { name: n(row.patientName) || t("booking.patient") }), cancel: t("appointmentsStaff.cancelled") }[action],
      );
      await loadAppointments();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId("");
    }
  }

  const stats = useMemo(() => {
    const items = data.items;
    const count = (test) => String(items.filter(test).length);
    return [
      { label: t("appointmentsStaff.onPage"), value: String(items.length), detail: t("appointmentsStaff.matching", { count: data.total }), accent: "#2E7D32" },
      { label: t("myAppointments.status.waiting"), value: count((item) => ["waiting", "checked_in", "called"].includes(item.status)), detail: t("appointmentsStaff.waitingHint"), accent: "#00879a" },
      { label: t("myAppointments.status.completed"), value: count((item) => item.status === "completed"), detail: t("appointmentsStaff.completedHint"), accent: "#d89812" },
      { label: t("booking.priorities.emergency"), value: count((item) => item.priority === "emergency"), detail: t("appointmentsStaff.emergencyHint"), accent: "#c83f3f" },
    ];
  }, [data, t]);

  const columns = [
    {
      key: "appointmentDate",
      label: t("appointmentsStaff.when"),
      render: (value, row) => (
        <span className="md:whitespace-nowrap">
          <span className="font-medium">{shortDay(String(value).slice(0, 10))}</span>
          <span className="block text-xs text-fg-muted">
            {clock(row.startTime)} · {row.appointmentNumber}
          </span>
        </span>
      ),
    },
    {
      key: "patientName",
      label: t("booking.patient"),
      render: (value, row) => (
        <Link className="font-medium text-primary hover:underline" to={`/patients/${row.patientId}`}>
          {n(value) || row.patientId}
          <span className="block text-xs font-normal text-fg-muted">{row.patientPhone || row.patientId}</span>
        </Link>
      ),
    },
    { key: "doctorName", label: t("slots.doctor"), hideOnMobile: false },
    { key: "reason", label: t("appointmentsStaff.reason"), render: (value) => <span className="line-clamp-2 max-w-[16rem]">{value || "—"}</span> },
    {
      key: "status",
      label: t("appointmentsStaff.status"),
      render: (value, row) => (
        <span className="flex flex-wrap gap-1">
          <Badge tone={statusTone(value)}>{statusLabel(value)}</Badge>
          {row.priority && row.priority !== "normal" ? <Badge tone={row.priority === "emergency" ? "danger" : "warning"}>{priorityLabel(row.priority)}</Badge> : null}
          {row.bookingSource === "online" ? <Badge tone="brand">{t("appointmentsStaff.fromApp")}</Badge> : null}
        </span>
      ),
    },
    {
      key: "actions",
      label: t("appointmentsStaff.actions"),
      render: (_value, row) => {
        const busy = busyId === row._id;
        return (
          <div className="flex flex-wrap gap-2">
            {row.status === "scheduled" ? (
              <Button disabled={busy || offline} onClick={() => runAction(row, "confirm")} size="sm" variant="secondary">
                {t("ui.confirm")}
              </Button>
            ) : null}
            {["scheduled", "confirmed"].includes(row.status) ? (
              <Button disabled={busy || offline} onClick={() => runAction(row, "checkIn")} size="sm" variant="outline">
                {t("appointmentsStaff.checkIn")}
              </Button>
            ) : null}
            {CANCELLABLE.includes(row.status) ? (
              <Button disabled={busy || offline} onClick={() => runAction(row, "cancel")} size="sm" variant="ghost">
                {t("common.cancel")}
              </Button>
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <Button onClick={() => setBookingOpen(true)}>
            <FiPlus aria-hidden="true" size={16} /> {t("booking.submit")}
          </Button>
        }
        breadcrumbs={getBreadcrumbs(location.pathname)}
        description={t("appointmentsStaff.description")}
        title={t("appointmentsStaff.title")}
      />

      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {stats.map((item) => (
          <StatCard accent={item.accent} detail={item.detail} key={item.label} label={item.label} value={item.value} />
        ))}
      </section>

      <Card>
        <CardHeader
          action={
            hasFilters ? (
              <Button onClick={() => setFilters({ ...EMPTY_FILTERS, from: todayIso() })} size="sm" variant="ghost">
                <FiX aria-hidden="true" size={14} /> {t("appointmentsStaff.clearFilters")}
              </Button>
            ) : null
          }
          title={t("appointmentsStaff.find")}
        />
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1.3fr_1.2fr]">
            <Input icon={FiSearch} label={t("booking.patient")} maxLength={100} onChange={setFilter("search")} placeholder={t("appointmentsStaff.searchPlaceholder")} value={filters.search} />
            <Input icon={FiCalendar} label={t("appointmentsStaff.from")} max={filters.to || undefined} onChange={setFilter("from")} type="date" value={filters.from} />
            <Input icon={FiCalendar} label={t("appointmentsStaff.to")} min={filters.from || undefined} onChange={setFilter("to")} type="date" value={filters.to} />
            <Select label={t("slots.doctor")} onChange={setFilter("doctorId")} value={filters.doctorId}>
              <option value="">{t("appointmentsStaff.allDoctors")}</option>
              {doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {n(doctor.name)} ({departmentName(doctor.department)})
                </option>
              ))}
            </Select>
            <Select label={t("appointmentsStaff.status")} onChange={setFilter("status")} value={filters.status}>
              <option value="">{t("appointmentsStaff.anyStatus")}</option>
              {STATUSES.map((status) => (
                <option className="capitalize" key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader
          description={offline ? t("appointmentsStaff.offline") : undefined}
          title={t("appointmentsStaff.title")}
        />
        <CardContent className="space-y-4">
          <DataTable
            caption={t("appointmentsStaff.title")}
            columns={columns}
            emptyDescription={hasFilters ? t("appointmentsStaff.emptyFiltered") : t("appointmentsStaff.emptyHint")}
            emptyTitle={t("appointmentsStaff.empty")}
            loading={loading}
            rows={data.items}
          />
          {!offline ? <Pagination limit={PAGE_SIZE} onChange={setPage} page={page} total={data.total} /> : null}
        </CardContent>
      </Card>

      <BookAppointmentDialog onBooked={loadAppointments} onClose={() => setBookingOpen(false)} open={bookingOpen} />
    </div>
  );
}
