import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiBell, FiCheckCircle, FiSend, FiSmartphone } from "react-icons/fi";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { getErrorMessage, useToast } from "../ui/Toast";
import { api } from "../../services/api";
import { disablePush, enablePush, getCurrentSubscription, pushPermission, pushSupported } from "../../utils/push";
import { Toggle } from "./Toggle";

const EXTRA_CHANNELS = ["sms", "whatsapp", "email"];

/**
 * "How should we reach you?" — the patient's reminder channels.
 * In-app (the bell) is always on. Phone notifications are turned on per
 * device; SMS / WhatsApp / email are switches saved with the settings form.
 */
export function ReminderChannelsCard({ channels, contact, dirty, onChange, onDevicesChanged }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [deviceOn, setDeviceOn] = useState(false);
  const [busy, setBusy] = useState("");
  const [testResult, setTestResult] = useState(null);

  useEffect(() => {
    getCurrentSubscription()
      .then((subscription) => setDeviceOn(Boolean(subscription) && pushPermission() === "granted"))
      .catch(() => setDeviceOn(false));
  }, []);

  const set = (channel, value) => onChange({ ...channels, [channel]: value });

  async function togglePush() {
    setBusy("push");
    try {
      if (deviceOn) {
        await disablePush();
        setDeviceOn(false);
        onDevicesChanged(Math.max(0, (contact.pushDevices || 1) - 1));
        toast.success(t("reminderChannels.pushOff"));
      } else {
        await enablePush();
        setDeviceOn(true);
        if (!channels.push) set("push", true);
        onDevicesChanged((contact.pushDevices || 0) + 1);
        toast.success(t("reminderChannels.pushOn"));
      }
    } catch (error) {
      const known = ["unsupported", "denied", "dismissed", "server-off"];
      toast.error(known.includes(error.message) ? t(`reminderChannels.pushError.${error.message}`) : getErrorMessage(error));
    } finally {
      setBusy("");
    }
  }

  async function sendTest() {
    setBusy("test");
    setTestResult(null);
    try {
      const response = await api.post("/me/test-reminder");
      setTestResult(response.data.data.deliveries);
      toast.success(t("reminderChannels.testSent"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy("");
    }
  }

  const available = contact?.available || {};
  const hint = (channel) => {
    if (!available[channel]) return t("reminderChannels.notSetUp");
    if (channel === "email") return contact.email || t("reminderChannels.noEmail");
    return contact.phone ? t("reminderChannels.toPhone", { phone: contact.phone }) : t("reminderChannels.noPhone");
  };
  const unusable = (channel) => !available[channel] || (channel === "email" ? !contact.email : !contact.phone);

  return (
    <Card>
      <CardHeader description={t("reminderChannels.description")} title={t("reminderChannels.title")} />
      <CardContent className="divide-y divide-line">
        <div className="flex items-start justify-between gap-4 py-3">
          <span>
            <span className="flex items-center gap-2 font-medium text-fg">
              <FiBell aria-hidden="true" size={16} />
              {t("reminderChannels.inApp")}
            </span>
            <span className="block text-sm text-fg-muted">{t("reminderChannels.inAppHint")}</span>
          </span>
          <Badge tone="success">{t("reminderChannels.alwaysOn")}</Badge>
        </div>

        <div className="py-3">
          <Toggle
            checked={channels.push}
            hint={t("reminderChannels.pushHint")}
            id="channel-push"
            label={t("reminderChannels.push")}
            onChange={(value) => set("push", value)}
          />
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-surface-muted px-3 py-2 text-sm">
            <FiSmartphone aria-hidden="true" size={16} />
            <span className="flex-1 text-fg-secondary">
              {!pushSupported()
                ? t("reminderChannels.pushError.unsupported")
                : deviceOn
                  ? t("reminderChannels.thisDeviceOn")
                  : pushPermission() === "denied"
                    ? t("reminderChannels.pushError.denied")
                    : t("reminderChannels.thisDeviceOff")}
            </span>
            {pushSupported() && pushPermission() !== "denied" ? (
              <Button loading={busy === "push"} onClick={togglePush} size="sm" variant={deviceOn ? "outline" : "primary"}>
                {deviceOn ? t("reminderChannels.turnOffHere") : t("reminderChannels.turnOnHere")}
              </Button>
            ) : null}
          </div>
        </div>

        {EXTRA_CHANNELS.map((channel) => (
          <Toggle
            key={channel}
            checked={channels[channel] && !unusable(channel)}
            disabled={unusable(channel)}
            hint={hint(channel)}
            id={`channel-${channel}`}
            label={t(`reminderChannels.${channel}`)}
            onChange={(value) => set(channel, value)}
          />
        ))}

        <div className="space-y-3 pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={dirty} loading={busy === "test"} onClick={sendTest} variant="secondary">
              <FiSend aria-hidden="true" />
              {t("reminderChannels.sendTest")}
            </Button>
            <span className="text-sm text-fg-muted">{dirty ? t("reminderChannels.saveFirst") : t("reminderChannels.sendTestHint")}</span>
          </div>
          {testResult ? (
            <ul aria-label={t("reminderChannels.testResult")} className="space-y-1 text-sm">
              {testResult.map((item) => (
                <li key={item.channel} className="flex items-center gap-2">
                  <FiCheckCircle aria-hidden="true" className={item.status === "failed" ? "text-danger" : item.status === "cancelled" ? "text-fg-muted" : "text-success"} size={14} />
                  <span className="font-medium">{t(`reminderChannels.${item.channel === "in_app" ? "inApp" : item.channel}`)}:</span>
                  <span className="text-fg-secondary">
                    {t(`reminderChannels.status.${item.status}`, { defaultValue: item.status })}
                    {item.failureReason ? ` — ${item.failureReason}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
