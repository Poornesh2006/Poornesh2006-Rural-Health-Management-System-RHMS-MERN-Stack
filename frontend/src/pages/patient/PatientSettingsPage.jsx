import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiAlertTriangle } from "react-icons/fi";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { ErrorState } from "../../components/ui/EmptyState";
import { Input } from "../../components/ui/Input";
import { LoadingBlock } from "../../components/ui/Spinner";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { api } from "../../services/api";
import { serverFieldErrors } from "../../utils/care-plan";
import { ReminderChannelsCard } from "../../components/settings/ReminderChannelsCard";
import { Toggle } from "../../components/settings/Toggle";
import { LanguageCard } from "../../components/settings/LanguageCard";

const SWITCHES = ["visitReminders", "doseReminders", "refillReminders", "expiryReminders", "missedVisitReminders", "healthCheckReminders", "appointmentMessages", "recordUpdates", "greetings", "yearlyCheckup", "announcements", "smsFallback"];

// Same allowed ranges as the server (keeps morning < afternoon < night).
const SLOT_RANGES = {
  morning: ["04:00", "11:00"],
  afternoon: ["11:30", "16:30"],
  night: ["17:00", "23:30"],
};

/**
 * Patient settings (the /settings page for patient accounts): which
 * reminders to get, the times they take medicines, and reminder language.
 */
export function PatientSettingsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  // Channels as last saved: the test button sends with saved choices only.
  const [savedChannels, setSavedChannels] = useState(null);
  const [state, setState] = useState({ loading: true, error: "", saving: false });

  const load = useCallback(async () => {
    setState({ loading: true, error: "", saving: false });
    try {
      const response = await api.get("/me/reminder-settings");
      setForm(response.data.data);
      setSavedChannels(response.data.data.channels);
      setState({ loading: false, error: "", saving: false });
    } catch (error) {
      setState({ loading: false, error: getErrorMessage(error), saving: false });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function setSlot(slot, value) {
    setForm((current) => ({ ...current, slotTimes: { ...current.slotTimes, [slot]: value } }));
    setErrors((current) => ({ ...current, [slot]: undefined }));
  }

  function validate() {
    const found = {};
    for (const [slot, [from, to]] of Object.entries(SLOT_RANGES)) {
      const value = form.slotTimes[slot];
      if (!value || value < from || value > to) found[slot] = `${t(`reminderSettings.${slot}`)}: ${from} – ${to}`;
    }
    return found;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;

    setState((current) => ({ ...current, saving: true }));
    try {
      const response = await api.put("/me/reminder-settings", {
        ...Object.fromEntries(SWITCHES.map((key) => [key, form[key]])),
        slotTimes: form.slotTimes,
        channels: form.channels,
      });
      const saved = response.data.data;
      setForm(saved);
      setSavedChannels(saved.channels);
      toast.success(saved.rescheduledDoses ? t("reminderSettings.dosesMoved", { count: saved.rescheduledDoses }) : t("reminderSettings.saved"));
    } catch (error) {
      const fieldErrors = serverFieldErrors(error);
      const slotErrors = Object.fromEntries(
        (error.response?.data?.errors || []).filter((item) => item.field?.startsWith("slotTimes.")).map((item) => [item.field.split(".")[1], item.message]),
      );
      setErrors({ ...fieldErrors, ...slotErrors });
      if (!Object.keys(slotErrors).length) toast.error(getErrorMessage(error));
    } finally {
      setState((current) => ({ ...current, saving: false }));
    }
  }

  const allOff = form && SWITCHES.every((key) => !form[key]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <h1 className="ui-heading">{t("reminderSettings.title")}</h1>
        <p className="mt-1 text-sm text-fg-secondary">{t("reminderSettings.description")}</p>
      </header>

      {/* The app language belongs to the person signed in, not to the family member being viewed. */}
      <LanguageCard />

      {state.loading ? <LoadingBlock /> : null}
      {state.error ? <ErrorState description={state.error} onRetry={load} /> : null}

      {form ? (
        <form className="space-y-6" noValidate onSubmit={handleSubmit}>
          <Card>
            <CardHeader title={t("reminderSettings.whichReminders")} />
            <CardContent className="divide-y divide-line">
              {SWITCHES.map((key) => (
                <Toggle
                  key={key}
                  checked={form[key]}
                  hint={t(`reminderSettings.${key}Hint`)}
                  id={`toggle-${key}`}
                  label={t(`reminderSettings.${key}`)}
                  onChange={(value) => setForm((current) => ({ ...current, [key]: value }))}
                />
              ))}
              {allOff ? (
                <p className="flex items-center gap-2 pt-3 text-sm text-warning" role="status">
                  <FiAlertTriangle aria-hidden="true" size={16} />
                  {t("reminderSettings.allOffWarning")}
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader description={t("reminderSettings.doseTimesHint")} title={t("reminderSettings.doseTimes")} />
            <CardContent className="grid gap-4 sm:grid-cols-3">
              {Object.entries(SLOT_RANGES).map(([slot, [from, to]]) => (
                <Input
                  key={slot}
                  error={errors[slot]}
                  hint={`${from} – ${to}`}
                  label={t(`reminderSettings.${slot}`)}
                  max={to}
                  min={from}
                  onChange={(event) => setSlot(slot, event.target.value)}
                  required
                  step={300}
                  type="time"
                  value={form.slotTimes[slot]}
                />
              ))}
            </CardContent>
          </Card>

          <ReminderChannelsCard
            channels={form.channels}
            contact={form.contact}
            dirty={JSON.stringify(form.channels) !== JSON.stringify(savedChannels)}
            onChange={(channels) => setForm((current) => ({ ...current, channels }))}
            onDevicesChanged={(pushDevices) => setForm((current) => ({ ...current, contact: { ...current.contact, pushDevices } }))}
          />

          <div className="flex justify-end">
            <Button className="w-full sm:w-auto" loading={state.saving} size="lg" type="submit">
              {t("reminderSettings.save")}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
