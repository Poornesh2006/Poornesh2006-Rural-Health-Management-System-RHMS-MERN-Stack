import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiPlus, FiSend } from "react-icons/fi";
import { PatientPicker } from "../../components/patients/PatientPicker";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { Dialog } from "../../components/ui/Dialog";
import { EmptyState, ErrorState } from "../../components/ui/EmptyState";
import { Input, Select, Textarea } from "../../components/ui/Input";
import { SkeletonRows } from "../../components/ui/Skeleton";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { serverFieldErrors } from "../../utils/care-plan";
import { formatNumber, formatWhen } from "../../utils/format";
import { useMessageNames } from "./MessageLog";
import { n } from "../../utils/names";

const TONES = { scheduled: "info", sending: "info", sent: "success", cancelled: "neutral" };
const EMPTY = { title: "", message: "", titleTa: "", messageTa: "", channels: ["in_app"], type: "everyone", value: "", patient: null, when: "now", scheduledFor: "" };

/** Messages an admin writes to one patient, a group or everyone, now or later. */
export function Announcements() {
  const { t } = useTranslation();
  const toast = useToast();
  const confirm = useConfirm();
  const names = useMessageNames();
  const { data, loading, error, reload } = useApi("/messages/campaigns", undefined, { every: 20000 });
  const [writing, setWriting] = useState(false);

  async function cancel(row) {
    const ok = await confirm({ title: t("announce.cancelTitle"), message: t("announce.cancelMessage", { title: row.title }), confirmLabel: t("announce.cancel"), cancelLabel: t("announce.keep") });
    if (!ok) return;
    try {
      await api.post(`/messages/campaigns/${row.id}/cancel`);
      toast.success(t("announce.cancelled"));
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    }
    reload({ quiet: true });
  }

  const audienceText = ({ type, value }) => (type === "everyone" ? t("announce.audience.everyone") : `${t(`announce.audience.${type}`)}: ${value}`);
  const newButton = (
    <Button onClick={() => setWriting(true)} size="lg">
      <FiPlus aria-hidden="true" /> {t("announce.new")}
    </Button>
  );

  return (
    <div className="space-y-4">
      {error ? <ErrorState description={error} onRetry={reload} /> : null}
      {loading && !data ? <SkeletonRows /> : null}
      {data?.length ? <div className="flex justify-end">{newButton}</div> : null}
      {data && !data.length ? <EmptyState action={newButton} description={t("announce.emptyHint")} icon={FiSend} title={t("announce.empty")} /> : null}
      <ul className="space-y-3">
        {(data || []).map((row) => (
          <Card key={row.id} as="li">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold text-fg">{row.title}</h3>
                <p className="mt-1 whitespace-pre-wrap text-sm text-fg-secondary">{row.message}</p>
              </div>
              <Badge tone={TONES[row.status]}>{t(`announce.status.${row.status}`)}</Badge>
            </div>
            <p className="mt-3 text-sm text-fg-muted">
              {audienceText(row.audience)} · {t("announce.people", { count: row.recipientCount })} · {row.channels.map((channel) => names.channel(channel)).join(", ")} · {formatWhen(row.scheduledFor)}
              {row.createdByName ? ` · ${n(row.createdByName)}` : ""}
            </p>
            {Object.keys(row.counts || {}).length ? (
              <p className="mt-1 text-sm text-fg-muted">
                {Object.entries(row.counts)
                  .map(([status, count]) => `${names.status(status)}: ${formatNumber(count)}`)
                  .join(" · ")}
              </p>
            ) : null}
            {row.status === "scheduled" ? (
              <Button className="mt-3" onClick={() => cancel(row)} size="sm" variant="outline">
                {t("announce.cancel")}
              </Button>
            ) : null}
          </Card>
        ))}
      </ul>
      {writing ? (
        <AnnouncementDialog
          onClose={() => setWriting(false)}
          onSaved={() => {
            setWriting(false);
            reload({ quiet: true });
          }}
        />
      ) : null}
    </div>
  );
}

function AnnouncementDialog({ onClose, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const confirm = useConfirm();
  const names = useMessageNames();
  const { data: audience } = useApi("/messages/audience");
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const change = (patch) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors({});
  };
  const set = (field) => (event) => change({ [field]: event.target.value });
  const options = form.type === "condition" ? audience?.conditions : form.type === "village" ? audience?.villages : null;
  const count = form.type === "everyone" ? audience?.everyone : form.type === "patient" ? Number(Boolean(form.patient)) : options?.find((item) => item.value === form.value)?.count || 0;

  async function submit(event) {
    event.preventDefault();
    const found = {};
    if (form.title.trim().length < 3) found.title = t("announce.need.title");
    if (form.message.trim().length < 5) found.message = t("announce.need.message");
    if (!form.channels.length) found.channels = t("announce.need.channels");
    if (!count) found.audience = t("announce.need.audience");
    if (form.when === "later" && !form.scheduledFor) found.scheduledFor = t("announce.need.time");
    setErrors(found);
    if (Object.keys(found).length) return;
    const ok = await confirm({ title: t("announce.confirmTitle"), message: t("announce.confirmMessage", { count }), confirmLabel: form.when === "now" ? t("announce.sendNow") : t("announce.schedule"), tone: "primary" });
    if (!ok) return;

    setSaving(true);
    try {
      await api.post("/messages/campaigns", {
        title: form.title,
        message: form.message,
        titleTa: form.titleTa,
        messageTa: form.messageTa,
        channels: form.channels,
        audience: { type: form.type, value: form.type === "patient" ? form.patient.patientId : form.value },
        scheduledFor: form.when === "later" ? form.scheduledFor : "",
      });
      toast.success(form.when === "now" ? t("announce.sending") : t("announce.scheduled"));
      onSaved();
    } catch (error) {
      setErrors(serverFieldErrors(error));
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      footer={
        <>
          <Button onClick={onClose} variant="secondary">
            {t("common.cancel")}
          </Button>
          <Button form="announcement-form" loading={saving} type="submit">
            <FiSend aria-hidden="true" /> {form.when === "now" ? t("announce.sendNow") : t("announce.schedule")}
          </Button>
        </>
      }
      onClose={onClose}
      open
      size="lg"
      title={t("announce.new")}
    >
      <form className="space-y-5" id="announcement-form" noValidate onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label={t("announce.who")} onChange={(event) => change({ type: event.target.value, value: "", patient: null })} value={form.type}>
            {["everyone", "condition", "village", "patient"].map((type) => (
              <option key={type} value={type}>
                {t(`announce.audience.${type}`)}
              </option>
            ))}
          </Select>
          {options ? (
            <Select error={errors.audience} label={t(`announce.audience.${form.type}`)} onChange={set("value")} required value={form.value}>
              <option value="">{t("announce.choose")}</option>
              {options.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.value} ({item.count})
                </option>
              ))}
            </Select>
          ) : null}
        </div>
        {form.type === "patient" ? <PatientPicker error={errors.audience} onChange={(patient) => change({ patient })} value={form.patient} /> : null}
        {count ? <p className="text-sm text-fg-muted">{t("announce.people", { count })}</p> : null}

        <Input error={errors.title} label={t("announce.titleLabel")} maxLength={100} onChange={set("title")} required value={form.title} />
        <Textarea error={errors.message} hint={t("announce.messageHint")} label={t("messageCenter.message")} maxLength={1000} onChange={set("message")} required rows={4} value={form.message} />
        <details>
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-primary">{t("announce.tamil")}</summary>
          <div className="mt-2 space-y-4">
            <Input label={t("announce.titleTa")} lang="ta" maxLength={100} onChange={set("titleTa")} value={form.titleTa} />
            <Textarea hint={t("announce.tamilHint")} label={t("announce.messageTa")} lang="ta" maxLength={1000} onChange={set("messageTa")} rows={3} value={form.messageTa} />
          </div>
        </details>

        <fieldset>
          <legend className="text-sm font-medium text-fg">{t("announce.how")}</legend>
          <div className="mt-1 flex flex-wrap gap-x-5">
            {["in_app", "email", "sms", "whatsapp"].map((channel) => (
              <label key={channel} className="flex min-h-11 items-center gap-2 text-sm text-fg">
                <input
                  checked={form.channels.includes(channel)}
                  onChange={(event) => change({ channels: event.target.checked ? [...form.channels, channel] : form.channels.filter((item) => item !== channel) })}
                  type="checkbox"
                />
                {names.channel(channel)}
              </label>
            ))}
          </div>
          {errors.channels ? (
            <p className="text-sm text-danger" role="alert">
              {errors.channels}
            </p>
          ) : null}
          {form.channels.includes("sms") ? <p className="text-sm text-fg-muted">{t("announce.smsNote")}</p> : null}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select label={t("announce.when")} onChange={set("when")} value={form.when}>
            <option value="now">{t("announce.now")}</option>
            <option value="later">{t("announce.later")}</option>
          </Select>
          {form.when === "later" ? <Input error={errors.scheduledFor} label={t("announce.time")} onChange={set("scheduledFor")} required type="datetime-local" value={form.scheduledFor} /> : null}
        </div>
      </form>
    </Dialog>
  );
}
