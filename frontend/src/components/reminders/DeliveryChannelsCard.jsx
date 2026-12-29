import { useCallback, useEffect, useState } from "react";
import { FiRefreshCw, FiTrash2 } from "react-icons/fi";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { useConfirm } from "../ui/ConfirmDialog";
import { getErrorMessage, useToast } from "../ui/Toast";
import { api } from "../../services/api";
import { formatDateTime } from "../../utils/care-plan";
import { tr } from "../../i18n";

const LABELS = {
  get in_app() { return tr("remindersStaff.channelInAppBell"); },
  get push() { return tr("remindersStaff.channelPhonePush"); },
  sms: "SMS",
  whatsapp: "WhatsApp",
  get email() { return tr("remindersStaff.channelEmail"); },
};

/** One line on how each channel is set up, for the status list. */
function describe(item) {
  if (item.channel === "in_app") return tr("remindersStaff.built");
  if (item.channel === "push") {
    if (!item.configured) return tr("remindersStaff.offAddPushPublic");
    return item.keySource === "env" ? tr("remindersStaff.keysFromEnv") : tr("remindersStaff.developmentKeysAutoCreated");
  }
  if (!item.configured) return tr("remindersStaff.keysMissing", { provider: item.provider });
  if (item.channel === "email" && !item.live) return tr("remindersStaff.previewOnlyGoesTest");
  return item.live ? tr("remindersStaff.sendingForReal", { provider: item.provider }) : tr("remindersStaff.mockGoesTestOutbox");
}

/**
 * Admin view of reminder delivery: which channels are live or in test mode,
 * and the "test outbox" — what SMS / WhatsApp / email would have said, so
 * everything can be checked before a real provider is plugged in.
 */
export function DeliveryChannelsCard({ refreshKey }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [data, setData] = useState({ channels: [], outbox: [] });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get("/reminders/channels");
      setData(response.data.data);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  async function clearOutbox() {
    const ok = await confirm({
      get title() { return tr("remindersStaff.clearTestOutbox"); },
      get message() { return tr("remindersStaff.removesPreviewMessagesListed"); },
      get confirmLabel() { return tr("remindersStaff.clearOutbox"); },
      tone: "danger",
    });
    if (!ok) return;
    try {
      await api.delete("/reminders/outbox");
      setData((current) => ({ ...current, outbox: [] }));
      toast.success(tr("remindersStaff.testOutboxCleared"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Card>
      <CardHeader
        action={
          <Button aria-label={tr("remindersStaff.refreshDeliveryChannels")} loading={loading} onClick={load} size="sm" variant="ghost">
            <FiRefreshCw aria-hidden="true" size={14} />
          </Button>
        }
        description={tr("remindersStaff.keysLiveOnlyBackend")}
        title={tr("remindersStaff.deliveryChannels")}
      />
      <CardContent className="space-y-5">
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {data.channels.map((item) => (
            <li key={item.channel} className="rounded-lg border border-line p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-fg">{LABELS[item.channel] || item.channel}</span>
                <Badge tone={!item.configured ? "danger" : item.live ? "success" : "warning"}>{!item.configured ? tr("remindersStaff.off") : item.live ? tr("remindersStaff.live") : tr("remindersStaff.test")}</Badge>
              </div>
              <p className="mt-1 text-xs text-fg-muted">{describe(item)}</p>
            </li>
          ))}
        </ul>

        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-fg">{tr("remindersStaff.outboxCount", { count: data.outbox.length })}</h3>
            {data.outbox.length ? (
              <Button onClick={clearOutbox} size="sm" variant="ghost">
                <FiTrash2 aria-hidden="true" size={14} /> {tr("remindersStaff.clear")}
              </Button>
            ) : null}
          </div>
          {data.outbox.length ? (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-lg border border-line">
              {data.outbox.map((item) => (
                <li key={item.id} className="p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                    <Badge tone="info">{LABELS[item.channel] || item.channel}</Badge>
                    <span>{tr("remindersStaff.to", { to: item.to })}</span>
                    <span>· {formatDateTime(item.at)}</span>
                  </div>
                  {item.title ? <p className="mt-1 font-medium text-fg">{item.title}</p> : null}
                  <p className="whitespace-pre-line text-fg-secondary">{item.body}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg bg-surface-muted p-3 text-sm text-fg-muted">
              {tr("remindersStaff.emptyWhenPatientPicks")}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
