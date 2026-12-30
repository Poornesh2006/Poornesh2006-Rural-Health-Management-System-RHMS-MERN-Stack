import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiDownload, FiEye, FiFile, FiImage, FiTrash2, FiUpload } from "react-icons/fi";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { useConfirm } from "../ui/ConfirmDialog";
import { Dialog } from "../ui/Dialog";
import { EmptyState, ErrorState } from "../ui/EmptyState";
import { Input, Select, Textarea } from "../ui/Input";
import { LoadingBlock } from "../ui/Spinner";
import { getErrorMessage, useToast } from "../ui/Toast";
import { api } from "../../services/api";
import i18n from "../../i18n";
import { formatDate, serverFieldErrors, todayIso } from "../../utils/care-plan";
import { n } from "../../utils/names";

export const REPORT_CATEGORIES = ["lab_result", "scan", "xray", "ecg", "discharge_summary", "referral_letter", "other"];
/** "lab_result" -> "Lab result" in the current language. */
export const reportCategoryLabel = (category) => i18n.t(`reports.category.${category}`, { defaultValue: category });

const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const MAX_BYTES = 10 * 1024 * 1024;

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Fetches the file with the user's login (it can't be a plain link) and returns a blob URL. */
async function fetchFile(basePath, report) {
  const response = await api.get(`${basePath}/reports/${report.id}/file`, { responseType: "blob" });
  return URL.createObjectURL(response.data);
}

async function downloadFile(basePath, report) {
  const url = await fetchFile(basePath, report);
  const link = document.createElement("a");
  link.href = url;
  link.download = report.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function UploadDialog({ open, onClose, basePath, onUploaded }) {
  const { t } = useTranslation();
  const toast = useToast();
  const fileRef = useRef(null);
  const empty = { file: null, title: "", category: "lab_result", reportDate: todayIso(), notes: "" };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [progress, setProgress] = useState(null);

  useEffect(() => {
    if (open) {
      setForm({ ...empty, reportDate: todayIso() });
      setErrors({});
      setProgress(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  function pickFile(file) {
    if (!file) return set("file", null);
    set("file", file);
    // Suggest a title from the file name if none yet.
    if (!form.title) set("title", file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 120));
  }

  function validate() {
    const found = {};
    if (!form.file) found.file = t("reports.errors.chooseFile");
    else if (!ALLOWED_TYPES.includes(form.file.type)) found.file = t("reports.errors.fileType");
    else if (form.file.size > MAX_BYTES) found.file = t("reports.errors.tooBig", { size: formatSize(form.file.size) });
    if (form.title.trim().length < 2) found.title = t("reports.errors.title");
    if (!form.reportDate) found.reportDate = t("reports.errors.date");
    else if (form.reportDate > todayIso()) found.reportDate = t("reports.errors.future");
    return found;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;

    const body = new FormData();
    body.append("title", form.title.trim());
    body.append("category", form.category);
    body.append("reportDate", form.reportDate);
    body.append("notes", form.notes.trim());
    body.append("file", form.file);
    setProgress(0);
    try {
      const response = await api.post(`${basePath}/reports`, body, {
        onUploadProgress: (event) => event.total && setProgress(Math.round((event.loaded / event.total) * 100)),
      });
      toast.success(t("reports.uploaded"));
      onUploaded(response.data.data);
      onClose();
    } catch (error) {
      const fieldErrors = serverFieldErrors(error);
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) toast.error(getErrorMessage(error));
    } finally {
      setProgress(null);
    }
  }

  const uploading = progress !== null;
  return (
    <Dialog
      description={t("reports.fileHint")}
      dismissible={!uploading}
      footer={
        <>
          <Button disabled={uploading} onClick={onClose} variant="secondary">
            {t("common.cancel")}
          </Button>
          <Button form="report-upload-form" loading={uploading} type="submit">
            {uploading ? t("reports.uploading", { progress }) : t("reports.upload")}
          </Button>
        </>
      }
      onClose={onClose}
      open={open}
      title={t("reports.uploadTitle")}
    >
      <form className="space-y-4" id="report-upload-form" noValidate onSubmit={handleSubmit}>
        <Input
          ref={fileRef}
          accept="application/pdf,image/jpeg,image/png"
          error={errors.file}
          hint={form.file ? `${form.file.name} · ${formatSize(form.file.size)}` : undefined}
          label={t("reports.file")}
          onChange={(event) => pickFile(event.target.files?.[0])}
          required
          type="file"
        />
        <Input error={errors.title} label={t("reports.title")} maxLength={120} onChange={(event) => set("title", event.target.value)} placeholder={t("reports.titlePlaceholder")} required value={form.title} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select error={errors.category} label={t("reports.type")} onChange={(event) => set("category", event.target.value)} required value={form.category}>
            {REPORT_CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {reportCategoryLabel(value)}
              </option>
            ))}
          </Select>
          <Input error={errors.reportDate} label={t("reports.date")} max={todayIso()} onChange={(event) => set("reportDate", event.target.value)} required type="date" value={form.reportDate} />
        </div>
        <Textarea error={errors.notes} label={t("reports.notes")} maxLength={1000} onChange={(event) => set("notes", event.target.value)} rows={3} value={form.notes} />
      </form>
    </Dialog>
  );
}

function ViewerDialog({ report, basePath, onClose }) {
  const { t } = useTranslation();
  const [url, setUrl] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setUrl(null);
    if (!report) return undefined;
    let objectUrl = null;
    let cancelled = false;
    setUrl(null);
    setError("");
    fetchFile(basePath, report)
      .then((value) => {
        objectUrl = value;
        if (cancelled) URL.revokeObjectURL(value);
        else setUrl(value);
      })
      .catch((reason) => !cancelled && setError(getErrorMessage(reason)));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [report, basePath]);

  return (
    <Dialog
      description={report ? `${reportCategoryLabel(report.category)} · ${formatDate(report.reportDate)}` : ""}
      footer={
        report ? (
          <>
            <Button onClick={onClose} variant="secondary">
              {t("ui.closeDialog")}
            </Button>
            <Button onClick={() => downloadFile(basePath, report)}>
              <FiDownload aria-hidden="true" size={16} /> {t("reports.download")}
            </Button>
          </>
        ) : null
      }
      onClose={onClose}
      open={Boolean(report)}
      size="xl"
      title={report?.title || ""}
    >
      {error ? <ErrorState description={error} /> : null}
      {!url && !error ? <LoadingBlock label={t("reports.opening")} /> : null}
      {url && report && report.mimeType === "application/pdf" ? (
        <iframe className="h-[70vh] w-full rounded-lg border border-line bg-white" src={url} title={report.title} />
      ) : null}
      {url && report && report.mimeType !== "application/pdf" ? (
        <img alt={report.title} className="mx-auto max-h-[70vh] rounded-lg border border-line object-contain" src={url} />
      ) : null}
      {report?.notes ? <p className="mt-3 whitespace-pre-line text-sm text-fg-secondary">{report.notes}</p> : null}
    </Dialog>
  );
}

/**
 * Uploaded reports for one patient.
 *   basePath  "/patients/<id>" for staff, "/me" for the patient app
 *   canUpload staff roles that may upload (patients: read-only)
 */
export function ReportsPanel({ basePath, canUpload = false, title }) {
  const { t } = useTranslation();
  const toast = useToast();
  const confirm = useConfirm();
  const [reports, setReports] = useState([]);
  const [category, setCategory] = useState("");
  const [state, setState] = useState({ loading: true, error: "" });
  const [uploadOpen, setUploadOpen] = useState(false);
  const [viewing, setViewing] = useState(null);

  const load = useCallback(async () => {
    setState({ loading: true, error: "" });
    try {
      const response = await api.get(`${basePath}/reports`, { params: category ? { category } : {} });
      setReports(response.data.data);
      setState({ loading: false, error: "" });
    } catch (error) {
      setState({ loading: false, error: getErrorMessage(error) });
    }
  }, [basePath, category]);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(report) {
    const ok = await confirm({
      title: t("reports.deleteTitle"),
      message: t("reports.deleteMessage", { title: report.title, file: report.fileName }),
      confirmLabel: t("reports.deleteConfirm"),
      cancelLabel: t("common.cancel"),
    });
    if (!ok) return;
    try {
      await api.delete(`${basePath}/reports/${report.id}`);
      setReports((current) => current.filter((item) => item.id !== report.id));
      toast.success(t("reports.deleted"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Card>
      <CardHeader
        action={
          canUpload ? (
            <Button onClick={() => setUploadOpen(true)} size="sm">
              <FiUpload aria-hidden="true" size={14} /> {t("reports.uploadShort")}
            </Button>
          ) : null
        }
        description={t("reports.description")}
        title={title || t("reports.panelTitle")}
      />
      <CardContent className="space-y-4">
        <Select aria-label={t("reports.filter")} onChange={(event) => setCategory(event.target.value)} value={category} wrapperClassName="sm:max-w-xs">
          <option value="">{t("reports.allTypes")}</option>
          {REPORT_CATEGORIES.map((value) => (
            <option key={value} value={value}>
              {reportCategoryLabel(value)}
            </option>
          ))}
        </Select>

        {state.error ? <ErrorState description={state.error} onRetry={load} /> : null}
        {state.loading && !reports.length ? <LoadingBlock /> : null}
        {!state.loading && !state.error && !reports.length ? (
          <EmptyState
            compact
            description={canUpload ? t("reports.emptyStaff") : t("reports.emptyPatient")}
            title={category ? t("reports.noneOfType") : t("reports.none")}
          />
        ) : null}

        {reports.length ? (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {reports.map((report) => {
              const Icon = report.mimeType === "application/pdf" ? FiFile : FiImage;
              return (
                <li key={report.id} className="flex flex-wrap items-center gap-3 p-3">
                  <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-surface-muted text-primary">
                    <Icon size={18} />
                  </span>
                  <button className="min-w-[10rem] flex-1 text-left" onClick={() => setViewing(report)} type="button">
                    <span className="block font-medium text-fg hover:text-primary hover:underline">{report.title}</span>
                    <span className="block text-xs text-fg-muted">
                      {formatDate(report.reportDate)} · {formatSize(report.size)}
                      {report.uploadedByName ? ` · ${t("reports.addedBy", { name: n(report.uploadedByName) })}` : ""}
                    </span>
                  </button>
                  <Badge tone="info">{reportCategoryLabel(report.category)}</Badge>
                  <div className="flex gap-1">
                    <Button aria-label={t("reports.viewOne", { title: report.title })} onClick={() => setViewing(report)} size="icon" variant="ghost">
                      <FiEye aria-hidden="true" size={16} />
                    </Button>
                    <Button aria-label={t("reports.downloadOne", { title: report.title })} onClick={() => downloadFile(basePath, report).catch((error) => toast.error(getErrorMessage(error)))} size="icon" variant="ghost">
                      <FiDownload aria-hidden="true" size={16} />
                    </Button>
                    {report.canDelete ? (
                      <Button aria-label={t("reports.deleteOne", { title: report.title })} onClick={() => remove(report)} size="icon" variant="ghost">
                        <FiTrash2 aria-hidden="true" className="text-danger" size={16} />
                      </Button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </CardContent>

      {canUpload ? (
        <UploadDialog basePath={basePath} onClose={() => setUploadOpen(false)} onUploaded={(report) => setReports((current) => [report, ...current])} open={uploadOpen} />
      ) : null}
      <ViewerDialog basePath={basePath} onClose={() => setViewing(null)} report={viewing} />
    </Card>
  );
}
