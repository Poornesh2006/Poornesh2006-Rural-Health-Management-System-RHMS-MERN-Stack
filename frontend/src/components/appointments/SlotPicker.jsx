import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiClock } from "react-icons/fi";
import { Input, Select } from "../ui/Input";
import { LoadingBlock } from "../ui/Spinner";
import { getErrorMessage } from "../ui/Toast";
import { api } from "../../services/api";
import { currentLocale } from "../../i18n";
import { addDays, todayIso } from "../../utils/care-plan";

import { MAX_BOOKING_DAYS_AHEAD, clock, shortDay } from "../../utils/time-slots";
import { departmentName, openHours } from "../../utils/doctors";
import { n } from "../../utils/names";
import { Avatar } from "../ui/Avatar";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** "Monday" (as stored) -> "Mon" / "திங்." in the reader's language. 2023-01-01 was a Sunday. */
const shortWeekday = (name) =>
  new Date(Date.UTC(2023, 0, 1 + WEEKDAYS.indexOf(name))).toLocaleDateString(currentLocale(), { timeZone: "UTC", weekday: "short" });

/**
 * Doctor → date → free time. Used by staff and patient booking.
 * value: { doctorId, date, startTime, endTime }   onChange(nextValue)
 */
/**
 * `refreshKey`: change it to reload the day (e.g. after a "just booked" clash).
 */
/** "MBBS, MD · 12 years · Speaks Tamil, English" from the doctor's profile. */
function doctorDetails(doctor, t) {
  const profile = doctor.profile;
  if (!profile) return "";
  return [
    profile.qualification,
    profile.experienceYears ? t("doctorProfile.years", { count: profile.experienceYears }) : "",
    profile.languages.length ? t("doctorProfile.speaks", { list: profile.languages.join(", ") }) : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export function SlotPicker({ value, onChange, errors = {}, refreshKey = 0 }) {
  const { t } = useTranslation();
  const [doctors, setDoctors] = useState([]);
  const [day, setDay] = useState(null);
  const [state, setState] = useState({ loading: false, error: "" });
  const today = todayIso();
  const quickDays = useMemo(() => Array.from({ length: 14 }, (_, index) => addDays(today, index)), [today]);
  const doctor = doctors.find((item) => item.id === value.doctorId);

  useEffect(() => {
    api
      .get("/doctor-schedules/doctors")
      .then((response) => setDoctors(response.data.data))
      .catch((error) => setState({ loading: false, error: getErrorMessage(error) }));
  }, []);

  useEffect(() => {
    if (!value.doctorId || !value.date) {
      setDay(null);
      return undefined;
    }
    let cancelled = false;
    setState({ loading: true, error: "" });
    api
      .get("/doctor-schedules/day", { params: { doctorId: value.doctorId, date: value.date } })
      .then((response) => !cancelled && (setDay(response.data.data), setState({ loading: false, error: "" })))
      .catch((error) => !cancelled && setState({ loading: false, error: getErrorMessage(error) }));
    return () => {
      cancelled = true;
    };
  }, [value.doctorId, value.date, refreshKey]);

  const set = (patch) => onChange({ ...value, ...patch });
  const worksOn = (isoDate) => !doctor || doctor.workingDays.includes(new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long" }));

  return (
    <div className="space-y-4">
      <Select error={errors.doctorId} label={t("slots.doctor")} onChange={(event) => set({ doctorId: event.target.value, startTime: "", endTime: "" })} required value={value.doctorId}>
        <option value="">{t("slots.chooseDoctor")}</option>
        {[...new Set(doctors.map((item) => item.department))].map((department) => (
          <optgroup key={department} label={departmentName(department)}>
            {doctors
              .filter((item) => item.department === department)
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {n(item.name)}
                </option>
              ))}
          </optgroup>
        ))}
      </Select>
      {doctor ? (
        <div className="flex items-start gap-3 rounded-lg bg-surface-muted p-3">
          <Avatar name={doctor.name} size={48} url={doctor.avatarUrl} />
          <div className="min-w-0 text-sm text-fg-secondary">
            <p className="font-semibold text-fg">{n(doctor.name)}</p>
            <p className="font-medium text-primary">{departmentName(doctor.department)}</p>
            {doctorDetails(doctor, t) ? <p>{doctorDetails(doctor, t)}</p> : null}
            <p>
              {doctor.workingDays.map(shortWeekday).join(", ")} · {openHours(doctor)}
              {doctor.room ? ` · ${doctor.room}` : ""}
            </p>
          </div>
        </div>
      ) : null}

      {value.doctorId ? (
        <div className="space-y-2">
          <span className="block text-sm font-medium text-fg">{t("slots.date")}</span>
          <div aria-label={t("slots.pickDay")} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group">
            {quickDays.map((isoDate) => {
              const selected = isoDate === value.date;
              const off = !worksOn(isoDate);
              return (
                <button
                  key={isoDate}
                  aria-pressed={selected}
                  className={`shrink-0 rounded-lg border px-3 py-2 text-sm transition-colors ${
                    selected ? "border-primary bg-primary text-fg-inverse" : off ? "border-line text-fg-muted line-through opacity-60" : "border-line-strong hover:bg-surface-hover"
                  }`}
                  disabled={off}
                  onClick={() => set({ date: isoDate, startTime: "", endTime: "" })}
                  title={off ? t("slots.notWorking") : undefined}
                  type="button"
                >
                  {isoDate === today ? t("slots.today") : shortDay(isoDate)}
                </button>
              );
            })}
          </div>
          <Input
            error={errors.date || errors.appointmentDate}
            label={t("slots.otherDate")}
            max={addDays(today, MAX_BOOKING_DAYS_AHEAD)}
            min={today}
            onChange={(event) => set({ date: event.target.value, startTime: "", endTime: "" })}
            type="date"
            value={value.date}
            wrapperClassName="sm:max-w-xs"
          />
        </div>
      ) : null}

      {value.doctorId && value.date ? (
        <fieldset className="space-y-2">
          <legend className="flex items-center gap-2 text-sm font-medium text-fg">
            <FiClock aria-hidden="true" size={14} /> {t("slots.time")} {day?.free ? <span className="font-normal text-fg-muted">({t("slots.free", { count: day.free })})</span> : null}
          </legend>
          {state.loading ? <LoadingBlock label={t("slots.checking")} /> : null}
          {state.error ? <p className="text-sm text-danger">{state.error}</p> : null}
          {!state.loading && day?.closedReason && !day.free ? (
            <p className="rounded-lg bg-surface-muted p-3 text-sm text-fg-secondary" role="status">
              {day.closedCode ? t(`slots.closed.${day.closedCode}`, { days: MAX_BOOKING_DAYS_AHEAD, weekday: t(`slots.weekday.${day.weekday}`, { defaultValue: day.weekday || "" }), defaultValue: day.closedReason }) : day.closedReason}
            </p>
          ) : null}
          {!state.loading && day?.free ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {day.slots.map((slot) => {
                const selected = slot.startTime === value.startTime;
                return (
                  <button
                    key={slot.startTime}
                    aria-label={`${clock(slot.startTime)}${slot.available ? "" : slot.state === "booked" ? ` (${t("slots.booked")})` : ` (${t("slots.unavailable")})`}`}
                    aria-pressed={selected}
                    className={`rounded-lg border px-2 py-2 text-sm tabular-nums transition-colors ${
                      selected
                        ? "border-primary bg-primary font-semibold text-fg-inverse"
                        : slot.available
                          ? "border-line-strong hover:border-primary hover:bg-surface-hover"
                          : "cursor-not-allowed border-line bg-surface-muted text-fg-muted line-through"
                    }`}
                    disabled={!slot.available}
                    onClick={() => set({ startTime: slot.startTime, endTime: slot.endTime })}
                    type="button"
                  >
                    {clock(slot.startTime)}
                  </button>
                );
              })}
            </div>
          ) : null}
          {errors.startTime ? <p className="text-sm text-danger">{errors.startTime}</p> : null}
        </fieldset>
      ) : null}
    </div>
  );
}
