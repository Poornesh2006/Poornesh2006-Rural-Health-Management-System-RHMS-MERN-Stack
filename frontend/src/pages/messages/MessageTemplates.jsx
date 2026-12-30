import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiEdit2, FiRotateCcw } from "react-icons/fi";
import { Toggle } from "../../components/settings/Toggle";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { Dialog } from "../../components/ui/Dialog";
import { ErrorState } from "../../components/ui/EmptyState";
import { Input, Select, Textarea } from "../../components/ui/Input";
import { SkeletonRows } from "../../components/ui/Skeleton";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { api } from "../../services/api";
import { serverFieldErrors } from "../../utils/care-plan";
import { useMessageNames } from "./MessageLog";

/** All message wording: one card per message, one version per channel and language. */
export function MessageTemplates({ templates }) {
  const { t } = useTranslation();
  const names = useMessageNames();
  const [channel, setChannel] = useState("email");
  const [language, setLanguage] = useState("en");
  const [editing, setEditing] = useState(null);
  const { data, loading, error, reload } = templates;

  const channels = useMemo(() => [...new Set((data || []).map((row) => row.channel))], [data]);
  const rows = (data || []).filter((row) => row.channel === channel && row.language === language);

  if (loading && !data) return <SkeletonRows />;
  if (error) return <ErrorState description={error} onRetry={reload} />;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:max-w-md sm:grid-cols-2">
        <Select label={t("messageCenter.channel")} onChange={(event) => setChannel(event.target.value)} value={channel}>
          {channels.map((value) => (
            <option key={value} value={value}>
              {names.channel(value)}
            </option>
          ))}
        </Select>
        <Select label={t("common.language")} onChange={(event) => setLanguage(event.target.value)} value={language}>
          <option value="en">{t("common.english")}</option>
          <option value="ta">{t("common.tamil")}</option>
        </Select>
      </div>
      <ul className="grid gap-4 lg:grid-cols-2">
        {rows.map((row) => (
          <Card key={row.id} as="li" className="flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-semibold text-fg">{names.template(row.templateCode)}</h3>
              {row.activeStatus ? null : <Badge tone="warning">{t("messageCenter.off")}</Badge>}
            </div>
            {row.subject ? <p className="mt-2 text-sm font-medium text-fg">{row.subject}</p> : null}
            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-fg-secondary" lang={row.language}>
              {row.body}
            </p>
            <div className="mt-auto pt-4">
              <Button onClick={() => setEditing(row)} size="sm" variant="secondary">
                <FiEdit2 aria-hidden="true" /> {t("messageCenter.edit")}
              </Button>
            </div>
          </Card>
        ))}
      </ul>
      {editing ? (
        <TemplateDialog
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload({ quiet: true });
          }}
          template={editing}
        />
      ) : null}
    </div>
  );
}

function TemplateDialog({ template, onClose, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const confirm = useConfirm();
  const names = useMessageNames();
  const bodyRef = useRef(null);
  const [form, setForm] = useState({
    subject: template.subject || "",
    body: template.body,
    buttonLabel: template.buttonLabel,
    providerTemplateId: template.providerTemplateId,
    activeStatus: template.activeStatus,
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState("");
  const isEmail = template.channel === "email";
  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  // {doctor_name} → a readable example, so the admin sees the finished message.
  const preview = (text) => text.replace(/\{\{?(\w+)\}?\}/g, (_match, name) => t(`messageCenter.examples.${name}`, { defaultValue: `[${name.replaceAll("_", " ")}]` }));

  function insert(name) {
    const box = bodyRef.current;
    const at = box?.selectionStart ?? form.body.length;
    setForm((current) => ({ ...current, body: `${current.body.slice(0, at)}{${name}}${current.body.slice(box?.selectionEnd ?? at)}` }));
    window.requestAnimationFrame(() => {
      box?.focus();
      box?.setSelectionRange(at + name.length + 2, at + name.length + 2);
    });
  }

  async function run(name, action, message) {
    setBusy(name);
    try {
      await action();
      toast.success(message);
      onSaved();
    } catch (error) {
      setErrors(serverFieldErrors(error));
      toast.error(getErrorMessage(error));
    } finally {
      setBusy("");
    }
  }

  async function restore() {
    const ok = await confirm({ title: t("messageCenter.restoreTitle"), message: t("messageCenter.restoreMessage"), confirmLabel: t("messageCenter.restore"), tone: "primary" });
    if (ok) run("restore", () => api.post(`/messages/templates/${template.id}/restore`), t("messageCenter.restored"));
  }

  return (
    <Dialog
      footer={
        <>
          <Button className="sm:mr-auto" loading={busy === "restore"} onClick={restore} variant="ghost">
            <FiRotateCcw aria-hidden="true" /> {t("messageCenter.restore")}
          </Button>
          <Button onClick={onClose} variant="secondary">
            {t("common.cancel")}
          </Button>
          <Button loading={busy === "save"} onClick={() => run("save", () => api.put(`/messages/templates/${template.id}`, form), t("messageCenter.saved"))}>
            {t("common.save")}
          </Button>
        </>
      }
      onClose={onClose}
      open
      size="xl"
      title={`${names.template(template.templateCode)} · ${names.channel(template.channel)} · ${template.language === "ta" ? t("common.tamil") : t("common.english")}`}
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          {isEmail ? <Input error={errors.subject} label={t("messageCenter.subject")} maxLength={160} onChange={set("subject")} value={form.subject} /> : null}
          <Textarea ref={bodyRef} error={errors.body} label={t("messageCenter.text")} maxLength={2000} onChange={set("body")} rows={7} value={form.body} />
          <div>
            <p className="text-sm font-medium text-fg">{t("messageCenter.variables")}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {template.variables.map((name) => (
                <button key={name} className="min-h-9 rounded-full border border-line-strong bg-surface px-3 font-mono text-xs text-fg-secondary hover:border-primary hover:text-primary" onClick={() => insert(name)} type="button">
                  {`{${name}}`}
                </button>
              ))}
            </div>
          </div>
          {isEmail ? <Input label={t("messageCenter.button")} maxLength={40} onChange={set("buttonLabel")} value={form.buttonLabel} /> : null}
          {["sms", "whatsapp"].includes(template.channel) ? <Input hint={t("messageCenter.providerIdHint")} label={t("messageCenter.providerId")} onChange={set("providerTemplateId")} value={form.providerTemplateId} /> : null}
          {template.templateCode === "otp" ? null : (
            <Toggle checked={form.activeStatus} hint={t("messageCenter.activeHint")} id="template-active" label={t("messageCenter.active")} onChange={(activeStatus) => setForm((current) => ({ ...current, activeStatus }))} />
          )}
        </div>
        <div>
          <p className="text-sm font-medium text-fg">{t("messageCenter.preview")}</p>
          <div className="mt-2 rounded-xl border border-line bg-surface-muted p-4" lang={template.language}>
            {isEmail ? <p className="mb-3 border-b border-line pb-2 font-semibold text-fg">{preview(form.subject)}</p> : null}
            <p className="whitespace-pre-wrap break-words text-sm text-fg">{preview(form.body)}</p>
            {isEmail && form.buttonLabel ? <span className="mt-4 inline-block rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-fg-inverse">{form.buttonLabel}</span> : null}
            <p className="mt-4 text-xs text-fg-muted">{t("messageCenter.optOutNote")}</p>
          </div>
          {template.channel === "sms" ? <p className="mt-2 text-sm text-fg-muted">{t("messageCenter.length", { count: preview(form.body).length })}</p> : null}
        </div>
      </div>
    </Dialog>
  );
}
