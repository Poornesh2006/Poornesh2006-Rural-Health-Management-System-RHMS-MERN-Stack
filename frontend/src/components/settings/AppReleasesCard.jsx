import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiEdit2, FiPlus } from "react-icons/fi";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { fileUrl, formatFileSize } from "../../utils/app-releases";
import { formatDay } from "../../utils/format";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { DataTable } from "../ui/DataTable";
import { Dialog } from "../ui/Dialog";
import { ErrorState } from "../ui/EmptyState";
import { Input, Select, Textarea } from "../ui/Input";
import { getErrorMessage, useToast } from "../ui/Toast";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

/** Admin: the app versions and download links shown on the download page. */
export function AppReleasesCard() {
  const { t } = useTranslation();
  const { data, loading, error, reload } = useApi("/app-releases");
  const [editing, setEditing] = useState(null);

  function addNew() {
    const newest = data.find((row) => row.platform === "android");
    setEditing({ platform: "android", version: "", versionCode: (newest?.versionCode || 0) + 1, downloadUrl: "", fileSizeBytes: "", releasedAt: today(), notes: "", notesTa: "", published: true });
  }

  const columns = [
    { key: "platform", label: t("appVersions.platform"), render: (value) => t(`install.platforms.${value}`) },
    { key: "version", label: t("install.versionLabel"), render: (value, row) => `${value} (${row.versionCode})` },
    { key: "releasedAt", label: t("install.dateLabel"), render: (value) => formatDay(value) },
    { key: "fileSizeBytes", label: t("install.sizeLabel"), render: (value) => formatFileSize(value) || "—" },
    { key: "downloadUrl", label: t("appVersions.link"), render: (value, row) => (fileUrl(row) ? <a className="inline-flex min-h-11 items-center break-all text-primary underline" download href={fileUrl(row)}>{t("install.draw.download")}</a> : "—") },
    { key: "published", label: t("appVersions.shownTo"), render: (value) => <Badge tone={value ? "success" : "neutral"}>{value ? t("appVersions.shown") : t("appVersions.hidden")}</Badge> },
    { key: "id", label: t("appVersions.change"), render: (_value, row) => (
        <Button onClick={() => setEditing({ ...row, releasedAt: row.releasedAt.slice(0, 10) })} size="md" variant="secondary">
          <FiEdit2 aria-hidden="true" /> {t("appVersions.change")}
        </Button>
      ) },
  ];

  return (
    <Card>
      <CardHeader
        action={
          <Button disabled={!data} onClick={addNew} size="lg" variant="secondary">
            <FiPlus aria-hidden="true" /> {t("appVersions.add")}
          </Button>
        }
        description={t("appVersions.description")}
        title={t("appVersions.title")}
      />
      <CardContent>
        {error ? <ErrorState description={error} onRetry={reload} /> : <DataTable columns={columns} emptyDescription={t("appVersions.emptyHint")} emptyTitle={t("appVersions.empty")} loading={loading && !data} rows={data || []} />}
      </CardContent>
      {editing ? <ReleaseDialog onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload({ quiet: true }); }} release={editing} /> : null}
    </Card>
  );
}

function ReleaseDialog({ release, onClose, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [form, setForm] = useState(release);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const field = (key) => ({ label: t(`appVersions.${key}`), error: errors[key], value: form[key], onChange: (event) => setForm({ ...form, [key]: event.target.value }) });

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const { id, ...body } = form;
      await (id ? api.put(`/app-releases/${id}`, body) : api.post("/app-releases", body));
      toast.success(t("appVersions.saved"));
      onSaved();
    } catch (failure) {
      const list = failure.response?.data?.errors || [];
      setErrors(Object.fromEntries(list.filter((item) => item.field).map((item) => [item.field, item.message])));
      toast.error(getErrorMessage(failure));
      setSaving(false);
    }
  }

  return (
    <Dialog
      footer={
        <>
          <Button onClick={onClose} size="lg" variant="secondary">{t("common.cancel")}</Button>
          <Button form="release-form" loading={saving} size="lg" type="submit">{t("common.save")}</Button>
        </>
      }
      onClose={onClose}
      open
      size="lg"
      title={release.id ? t("appVersions.editTitle") : t("appVersions.add")}
    >
      <form className="grid gap-4 sm:grid-cols-2" id="release-form" noValidate onSubmit={submit}>
        <Select {...field("platform")} disabled={Boolean(release.id)}>
          <option value="android">{t("install.platforms.android")}</option>
          <option value="web">{t("install.platforms.web")}</option>
        </Select>
        <Input {...field("releasedAt")} type="date" />
        <Input {...field("version")} placeholder="1.1.0" />
        <Input {...field("versionCode")} hint={t("appVersions.versionCodeHint")} inputMode="numeric" />
        <Input {...field("downloadUrl")} hint={t("appVersions.downloadUrlHint")} wrapperClassName="sm:col-span-2" />
        <Input {...field("fileSizeBytes")} inputMode="numeric" wrapperClassName="sm:col-span-2" />
        <Textarea {...field("notes")} maxLength={300} rows={3} />
        <Textarea {...field("notesTa")} maxLength={300} rows={3} />
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-fg sm:col-span-2">
          <input checked={form.published} className="h-5 w-5" onChange={(event) => setForm({ ...form, published: event.target.checked })} type="checkbox" />
          {t("appVersions.published")}
        </label>
      </form>
    </Dialog>
  );
}
