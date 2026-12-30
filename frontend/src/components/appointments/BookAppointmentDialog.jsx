import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiCheck, FiSearch } from "react-icons/fi";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Input, Select, Textarea } from "../ui/Input";
import { getErrorMessage, useToast } from "../ui/Toast";
import { useConnectivity } from "../../context/ConnectivityContext";
import { api } from "../../services/api";
import { serverFieldErrors, todayIso } from "../../utils/care-plan";
import { clock, shortDay } from "../../utils/time-slots";
import { SlotPicker } from "./SlotPicker";
import { n } from "../../utils/names";

const PRIORITIES = ["normal", "senior_citizen", "pregnant", "child", "disability", "emergency"];

/** Patient search box with a short result list. */
function PatientPicker({ value, onChange, error }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);

  useEffect(() => {
    if (search.trim().length < 2) {
      setResults([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      api
        .get("/patients", { params: { search: search.trim(), limit: 6 } })
        .then((response) => setResults(response.data.data.items))
        .catch(() => setResults([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-primary bg-primary-soft px-3 py-2">
        <div>
          <p className="font-medium text-fg">{n(value.fullName)}</p>
          <p className="text-xs text-fg-secondary">
            {value.patientId} · {value.phone}
          </p>
        </div>
        <Button onClick={() => onChange(null)} size="sm" variant="ghost">
          {t("booking.change")}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Input
        autoFocus
        error={error}
        label={t("booking.patient")}
        icon={FiSearch}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={t("booking.patientSearch")}
        required
        value={search}
      />
      {results.length ? (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {results.map((patient) => (
            <li key={patient.patientId}>
              <button className="w-full px-3 py-2 text-left hover:bg-surface-hover" onClick={() => onChange(patient)} type="button">
                <span className="font-medium text-fg">{n(patient.fullName)}</span>
                <span className="block text-xs text-fg-muted">
                  {patient.patientId} · {patient.phone} · {patient.address?.village || ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : search.trim().length >= 2 ? (
        <p className="text-sm text-fg-muted">{t("booking.noMatch")}</p>
      ) : null}
    </div>
  );
}

/**
 * Staff booking: patient → doctor → day → free time → reason.
 * `initialPatient` pre-fills the patient (e.g. from their profile page).
 */
export function BookAppointmentDialog({ open, onClose, onBooked, initialPatient = null }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { isOnline, queueMutation } = useConnectivity();
  const [patient, setPatient] = useState(initialPatient);
  const [slot, setSlot] = useState({ doctorId: "", date: todayIso(), startTime: "", endTime: "" });
  const [details, setDetails] = useState({ reason: "", priority: "normal" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (open) {
      setPatient(initialPatient);
      setSlot({ doctorId: "", date: todayIso(), startTime: "", endTime: "" });
      setDetails({ reason: "", priority: "normal" });
      setErrors({});
    }
  }, [open, initialPatient]);

  /** Drop an error as soon as its field gets a value. */
  const clearError = (...keys) => setErrors((current) => (keys.some((key) => current[key]) ? Object.fromEntries(Object.entries(current).filter(([key]) => !keys.includes(key))) : current));

  function changeSlot(next) {
    setSlot(next);
    if (next.doctorId) clearError("doctorId");
    if (next.startTime) clearError("startTime", "appointmentDate", "date");
  }

  function validate() {
    const found = {};
    if (!patient) found.patient = t("booking.errors.patient");
    if (!slot.doctorId) found.doctorId = t("slots.chooseDoctor");
    if (!slot.startTime) found.startTime = t("booking.errors.time");
    if (details.reason.trim().length < 3) found.reason = t("booking.errors.reason");
    return found;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;

    const payload = {
      patientId: patient.patientId,
      doctorId: slot.doctorId,
      department: "General OP", // the server uses the doctor's own department
      appointmentDate: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      appointmentType: "general_consultation",
      bookingSource: "reception",
      reason: details.reason.trim(),
      priority: details.priority,
    };

    setSaving(true);
    try {
      if (!isOnline) {
        await queueMutation({ method: "post", url: "/appointments", body: payload });
        toast.info(t("booking.offlineQueued"));
        onClose();
        return;
      }
      await api.post("/appointments", payload);
      toast.success(t("booking.booked", { name: n(patient.fullName), when: `${shortDay(slot.date)}, ${clock(slot.startTime)}` }));
      onBooked?.();
      onClose();
    } catch (error) {
      const fieldErrors = serverFieldErrors(error);
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) toast.error(getErrorMessage(error));
      // The slot may have just been taken: refresh the times.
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
      description={t("booking.description")}
      footer={
        <>
          <Button disabled={saving} onClick={onClose} variant="secondary">
            {t("common.cancel")}
          </Button>
          <Button form="book-appointment-form" loading={saving} type="submit">
            <FiCheck aria-hidden="true" size={16} /> {t("booking.submit")}
          </Button>
        </>
      }
      onClose={onClose}
      open={open}
      size="lg"
      title={t("booking.title")}
    >
      <form className="space-y-5" id="book-appointment-form" noValidate onSubmit={handleSubmit}>
        <PatientPicker
          error={errors.patient || errors.patientId}
          onChange={(next) => {
            setPatient(next);
            if (next) clearError("patient", "patientId");
          }}
          value={patient}
        />
        <SlotPicker errors={errors} onChange={changeSlot} refreshKey={refreshKey} value={slot} />
        <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
          <Textarea
            error={errors.reason}
            label={t("booking.reason")}
            maxLength={300}
            onChange={(event) => {
              setDetails((current) => ({ ...current, reason: event.target.value }));
              if (event.target.value.trim().length >= 3) clearError("reason");
            }}
            required
            rows={2}
            value={details.reason}
          />
          <Select label={t("booking.priority")} onChange={(event) => setDetails((current) => ({ ...current, priority: event.target.value }))} value={details.priority}>
            {PRIORITIES.map((value) => (
              <option key={value} value={value}>
                {t(`booking.priorities.${value}`)}
              </option>
            ))}
          </Select>
        </div>
      </form>
    </Dialog>
  );
}
