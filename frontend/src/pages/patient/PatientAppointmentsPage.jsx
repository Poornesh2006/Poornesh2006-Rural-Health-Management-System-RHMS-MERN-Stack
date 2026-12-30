import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { FiCalendar, FiCheck, FiClock, FiPlus, FiUser } from "react-icons/fi";
import { SlotPicker } from "../../components/appointments/SlotPicker";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { Dialog } from "../../components/ui/Dialog";
import { EmptyState, ErrorState } from "../../components/ui/EmptyState";
import { Textarea } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { LoadingBlock } from "../../components/ui/Spinner";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { api } from "../../services/api";
import { serverFieldErrors, todayIso } from "../../utils/care-plan";
import { clock, shortDay } from "../../utils/time-slots";
import { n } from "../../utils/names";
import { departmentName } from "../../utils/doctors";

const statusTone = (status) =>
  status === "completed" ? "success" : ["cancelled", "missed"].includes(status) ? "danger" : status === "confirmed" ? "brand" : "neutral";

/** Patient booking: doctor → day → free time → reason. Everything goes through /me. */
function BookVisitDialog({ open, onClose, onBooked }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [slot, setSlot] = useState({ doctorId: "", date: todayIso(), startTime: "", endTime: "" });
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (open) {
      setSlot({ doctorId: "", date: todayIso(), startTime: "", endTime: "" });
      setReason("");
      setErrors({});
    }
  }, [open]);

  /** Drop an error as soon as its field gets a value. */
  const clearError = (...keys) => setErrors((current) => (keys.some((key) => current[key]) ? Object.fromEntries(Object.entries(current).filter(([key]) => !keys.includes(key))) : current));

  function changeSlot(next) {
    setSlot(next);
    if (next.doctorId) clearError("doctorId");
    if (next.startTime) clearError("startTime", "date");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = {};
    if (!slot.doctorId) found.doctorId = t("myAppointments.chooseDoctor");
    if (!slot.startTime) found.startTime = t("myAppointments.pickTime");
    if (reason.trim().length < 3) found.reason = t("myAppointments.reasonError");
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      const response = await api.post("/me/appointments", {
        doctorId: slot.doctorId,
        date: slot.date,
        startTime: slot.startTime,
        reason: reason.trim(),
      });
      const booked = response.data.data;
      toast.success(t("myAppointments.booked", { doctor: n(booked.doctorName), day: shortDay(booked.date), time: clock(booked.startTime) }));
      onBooked();
      onClose();
    } catch (error) {
      const fieldErrors = serverFieldErrors(error);
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) toast.error(getErrorMessage(error));
      if (error.response?.status === 409) {
        setSlot((current) => ({ ...current, startTime: "", endTime: "" }));
        setRefreshKey((key) => key + 1);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      description={t("myAppointments.bookDescription")}
      footer={
        <>
          <Button disabled={saving} onClick={onClose} variant="secondary">
            {t("myAppointments.close")}
          </Button>
          <Button form="book-visit-form" loading={saving} type="submit">
            <FiCheck aria-hidden="true" size={16} /> {t("myAppointments.confirmBooking")}
          </Button>
        </>
      }
      onClose={onClose}
      open={open}
      size="lg"
      title={t("myAppointments.bookTitle")}
    >
      <form className="space-y-5" id="book-visit-form" noValidate onSubmit={handleSubmit}>
        <SlotPicker errors={errors} onChange={changeSlot} refreshKey={refreshKey} value={slot} />
        <Textarea
          error={errors.reason}
          hint={t("myAppointments.reasonHint")}
          label={t("myAppointments.reason")}
          maxLength={300}
          onChange={(event) => {
            setReason(event.target.value);
            if (event.target.value.trim().length >= 3) clearError("reason");
          }}
          required
          rows={2}
          value={reason}
        />
      </form>
    </Dialog>
  );
}

/** One appointment as a card row. */
function AppointmentRow({ item, onCancel, busy }) {
  const { t } = useTranslation();
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        <p className="flex flex-wrap items-center gap-2 font-semibold text-fg">
          <FiCalendar aria-hidden="true" className="text-primary" size={16} />
          {shortDay(item.date)}
          <span className="flex items-center gap-1 font-normal text-fg-secondary">
            <FiClock aria-hidden="true" size={14} /> {clock(item.startTime)}
          </span>
          <Badge tone={statusTone(item.status)}>{t(`myAppointments.status.${item.status}`, item.status)}</Badge>
        </p>
        <p className="flex items-center gap-2 text-sm text-fg-secondary">
          <FiUser aria-hidden="true" size={14} /> {n(item.doctorName) || "—"} · {departmentName(item.department)}
        </p>
        {item.reason ? <p className="text-sm text-fg-muted">{item.reason}</p> : null}
        {item.status === "cancelled" && item.cancellationReason ? <p className="text-xs text-fg-muted">{item.cancellationReason}</p> : null}
      </div>
      {onCancel ? (
        item.canCancel ? (
          <Button className="self-start sm:self-center" disabled={busy} onClick={() => onCancel(item)} size="sm" variant="outline">
            {t("myAppointments.cancel")}
          </Button>
        ) : (
          <p className="max-w-[14rem] text-xs text-fg-muted">{t("myAppointments.cancelTooLate")}</p>
        )
      ) : null}
    </li>
  );
}

/**
 * "My appointments" for the signed-in patient: upcoming visits (with cancel),
 * a booking dialog, and past visits. Only ever shows the patient's own data.
 */
export function PatientAppointmentsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [state, setState] = useState({ loading: true, error: "" });
  const [searchParams, setSearchParams] = useSearchParams();
  // Links in messages ("Book again") open the booking form straight away.
  const [bookingOpen, setBookingOpen] = useState(() => searchParams.get("book") === "1");
  const closeBooking = () => {
    setBookingOpen(false);
    if (searchParams.has("book")) setSearchParams({}, { replace: true });
  };
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await api.get("/me/appointments");
      setData(response.data.data);
      setState({ loading: false, error: "" });
    } catch (error) {
      setState({ loading: false, error: getErrorMessage(error) });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCancel(item) {
    const ok = await confirm({
      title: t("myAppointments.cancelTitle"),
      message: t("myAppointments.cancelMessage", { doctor: n(item.doctorName), day: shortDay(item.date), time: clock(item.startTime) }),
      confirmLabel: t("myAppointments.cancelConfirm"),
      cancelLabel: t("myAppointments.keep"),
      tone: "danger",
    });
    if (!ok) return;
    setBusyId(item.id);
    try {
      await api.post(`/me/appointments/${item.id}/cancel`, {});
      toast.success(t("myAppointments.cancelled"));
      await load();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId("");
    }
  }

  if (state.loading) return <LoadingBlock label={t("myAppointments.title")} />;
  if (state.error) return <ErrorState description={state.error} onRetry={load} title={t("myAppointments.title")} />;

  const upcomingBooked = data.upcoming.filter((item) => ["scheduled", "confirmed"].includes(item.status)).length;
  const atLimit = upcomingBooked >= data.maxUpcoming;

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <Button disabled={atLimit} onClick={() => setBookingOpen(true)}>
            <FiPlus aria-hidden="true" size={16} /> {t("myAppointments.book")}
          </Button>
        }
        description={t("myAppointments.description")}
        title={t("myAppointments.title")}
      />

      <Card>
        <CardHeader description={t("myAppointments.rules", { max: data.maxUpcoming })} title={t("myAppointments.upcoming")} />
        <CardContent className="space-y-3">
          {atLimit ? (
            <p className="rounded-lg bg-warning-soft px-3 py-2 text-sm text-fg" role="status">
              {t("myAppointments.limitReached", { max: data.maxUpcoming })}
            </p>
          ) : null}
          {data.upcoming.length ? (
            <ul className="space-y-3">
              {data.upcoming.map((item) => (
                <AppointmentRow busy={busyId === item.id} item={item} key={item.id} onCancel={handleCancel} />
              ))}
            </ul>
          ) : (
            <EmptyState
              action={
                <Button onClick={() => setBookingOpen(true)} size="sm">
                  <FiPlus aria-hidden="true" size={14} /> {t("myAppointments.book")}
                </Button>
              }
              compact
              description={t("myAppointments.noUpcomingHint")}
              title={t("myAppointments.noUpcoming")}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader title={t("myAppointments.past")} />
        <CardContent>
          {data.past.length ? (
            <ul className="space-y-3">
              {data.past.map((item) => (
                <AppointmentRow item={item} key={item.id} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-fg-muted">{t("myAppointments.noPast")}</p>
          )}
        </CardContent>
      </Card>

      <BookVisitDialog onBooked={load} onClose={closeBooking} open={bookingOpen} />
    </div>
  );
}
