import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { api } from "../../services/api";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { DataTable } from "../../components/ui/DataTable";
import { Input } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { Tabs } from "../../components/ui/Tabs";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { currentLocale, tr, codeLabel } from "../../i18n";


/** Report field names are database keys; show a readable name in the app language. */
const fieldLabel = (field) => tr(`reportsPage.fields.${field}`, { defaultValue: field });
function toQueryString(params) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach((item) => search.append(key, item));
    } else if (value !== undefined && value !== null && value !== "") {
      search.append(key, value);
    }
  });
  return search.toString();
}

async function downloadExport(params) {
  const query = toQueryString(params);
  const response = await fetch(`http://localhost:5000/api/v1/reports/export?${query}`, {
    headers: {
      Authorization: `Bearer ${window.localStorage.getItem("rhms-access-token")}`,
    },
  });
  const blob = await response.blob();
  const contentDisposition = response.headers.get("Content-Disposition") || "";
  const filenameMatch = contentDisposition.match(/filename="(.+)"/);
  const filename = filenameMatch ? filenameMatch[1] : "rhms-report";
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export function ReportsPage() {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState("templates");
  const [templates, setTemplates] = useState([]);
  const [savedReports, setSavedReports] = useState([]);
  const [preview, setPreview] = useState(null);
  const [builder, setBuilder] = useState({
    module: "patients",
    fields: ["patientId", "gender", "age", "createdAt", "village"],
    preset: "this_month",
    comparison: "none",
    village: "",
    department: "",
    sortingField: "",
    sortingDirection: "desc",
    chartType: "table",
    exportFormat: "pdf",
    reportTitle: "RHMS Analytics Report",
  });
  const [saveForm, setSaveForm] = useState({ reportName: "", description: "", visibility: "private" });

  async function loadReportMeta() {
    const [templatesResponse, savedResponse] = await Promise.all([
      api.get("/reports/templates"),
      api.get("/reports/saved"),
    ]);
    setTemplates(templatesResponse.data.data);
    setSavedReports(savedResponse.data.data);
  }

  useEffect(() => {
    loadReportMeta();
  }, []);

  const availableFields = useMemo(() => {
    const byModule = {
      patients: ["patientId", "fullName", "gender", "age", "bloodGroup", "status", "createdAt", "village"],
      visits: ["visitId", "patientId", "doctorName", "diagnosis", "visitStatus", "visitDate", "followUpDate"],
      appointments: ["appointmentNumber", "patientId", "doctorName", "department", "appointmentDate", "status", "priority", "bookingSource"],
      queue: ["displayToken", "patientId", "doctorName", "department", "status", "priority", "estimatedWaitMinutes"],
      prescriptions: ["prescriptionNumber", "patientId", "doctorName", "status", "issuedAt", "dispensedAt"],
      pharmacy_stock: ["medicineName", "batchNumber", "availableQuantity", "expiryDate", "status", "supplierName"],
      lab_requests: ["requestNumber", "patientId", "doctorName", "priority", "status", "requestedAt", "completedAt"],
      lab_results: ["testName", "patientId", "criticalFlag", "verifiedAt", "doctorReviewedAt"],
      vaccinations: ["certificateNumber", "patientId", "vaccineName", "doseNumber", "administeredDate", "nextDoseDate", "village"],
      follow_ups: ["visitId", "patientId", "doctorName", "followUpDate", "visitStatus"],
      audit_logs: ["createdAt", "actorId", "actorRole", "action", "resourceType", "resourceId", "ipAddress"],
    };
    return byModule[builder.module] || [];
  }, [builder.module]);

  async function handlePreview() {
    const response = await api.get(`/reports/preview?${toQueryString(builder)}`);
    setPreview(response.data.data);
  }

  async function handleSavePreset() {
    await api.post("/reports/saved", {
      reportName: saveForm.reportName,
      description: saveForm.description,
      visibility: saveForm.visibility,
      module: builder.module,
      filters: builder,
      columns: builder.fields,
      grouping: "",
      sorting: { field: builder.sortingField, direction: builder.sortingDirection },
      chartType: builder.chartType,
      exportFormat: builder.exportFormat,
    });
    setSaveForm({ reportName: "", description: "", visibility: "private" });
    await loadReportMeta();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={getBreadcrumbs(location.pathname)}
        description={tr("reportsPage.templateReportsSavedPresets")}
        eyebrow={tr("reportsPage.reports")}
        title={tr("reportsPage.reportingWorkspace")}
      />

      <Tabs
        items={[
          { get label() { return tr("reportsPage.templates"); }, value: "templates" },
          { get label() { return tr("reportsPage.builder"); }, value: "builder" },
          { get label() { return tr("reportsPage.saved"); }, value: "saved" },
          { get label() { return tr("reportsPage.preview"); }, value: "preview" },
        ]}
        onChange={setActiveTab}
        value={activeTab}
      />

      {activeTab === "templates" ? (
        <section className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {templates.map((template) => (
            <Card key={template.id}>
              <CardHeader eyebrow={codeLabel(template.module)} title={tr(`reportsPage.templateNames.${template.id}`, { defaultValue: template.label })} />
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {template.columns.map((column) => (
                    <Badge key={column} tone="neutral">{fieldLabel(column)}</Badge>
                  ))}
                </div>
                <Button
                  onClick={() => {
                    setBuilder((current) => ({ ...current, module: template.module, fields: template.columns }));
                    setActiveTab("builder");
                  }}
                  size="lg"
                  type="button"
                >
                  {tr("reportsPage.useTemplate")}
                </Button>
              </CardContent>
            </Card>
          ))}
        </section>
      ) : null}

      {activeTab === "builder" ? (
        <section className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
          <Card>
            <CardHeader eyebrow={tr("reportsPage.customBuilder")} title={tr("reportsPage.buildRoleControlledReport")} />
            <CardContent className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("reportsPage.module")}</span>
                <select
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm"
                  onChange={(event) => setBuilder((current) => ({ ...current, module: event.target.value, fields: [] }))}
                  value={builder.module}
                >
                  <option value="patients">{tr("reportsPage.patients")}</option>
                  <option value="visits">{tr("reportsPage.visits")}</option>
                  <option value="appointments">{tr("reportsPage.appointments")}</option>
                  <option value="queue">{tr("reportsPage.queue")}</option>
                  <option value="prescriptions">{tr("reportsPage.prescriptions")}</option>
                  <option value="pharmacy_stock">{tr("reportsPage.pharmacyStock")}</option>
                  <option value="lab_requests">{tr("reportsPage.labRequests")}</option>
                  <option value="lab_results">{tr("reportsPage.labResults")}</option>
                  <option value="vaccinations">{tr("reportsPage.vaccinations")}</option>
                  <option value="follow_ups">{tr("reportsPage.followUps")}</option>
                  <option value="audit_logs">{tr("reportsPage.auditLogs")}</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("reportsPage.preset")}</span>
                <select
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm"
                  onChange={(event) => setBuilder((current) => ({ ...current, preset: event.target.value }))}
                  value={builder.preset}
                >
                  <option value="today">{tr("reportsPage.today")}</option>
                  <option value="this_week">{tr("reportsPage.week")}</option>
                  <option value="this_month">{tr("reportsPage.month")}</option>
                  <option value="last_month">{tr("reportsPage.lastMonth")}</option>
                  <option value="this_year">{tr("reportsPage.year")}</option>
                </select>
              </label>
              <Input label={tr("reportsPage.villageFilter")} onChange={(event) => setBuilder((current) => ({ ...current, village: event.target.value }))} value={builder.village} />
              <Input label={tr("reportsPage.departmentFilter")} onChange={(event) => setBuilder((current) => ({ ...current, department: event.target.value }))} value={builder.department} />
              <label className="block md:col-span-2">
                <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("reportsPage.columns")}</span>
                <div className="flex flex-wrap gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] p-3">
                  {availableFields.map((field) => {
                    const active = builder.fields.includes(field);
                    return (
                      <button
                        className={`rounded-full px-3 py-2 text-sm ${active ? "bg-[var(--color-brand)] text-white" : "bg-[var(--color-surface-elevated)] text-[var(--color-foreground)]"}`}
                        key={field}
                        onClick={() =>
                          setBuilder((current) => ({
                            ...current,
                            fields: active ? current.fields.filter((item) => item !== field) : [...current.fields, field],
                          }))
                        }
                        type="button"
                      >
                        {fieldLabel(field)}
                      </button>
                    );
                  })}
                </div>
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("reportsPage.exportFormat")}</span>
                <select
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm"
                  onChange={(event) => setBuilder((current) => ({ ...current, exportFormat: event.target.value }))}
                  value={builder.exportFormat}
                >
                  <option value="pdf">{tr("reportsPage.pdf")}</option>
                  <option value="xlsx">{tr("reportsPage.xlsx")}</option>
                  <option value="csv">{tr("reportsPage.csv")}</option>
                </select>
              </label>
              <Input label={tr("reportsPage.reportTitle")} onChange={(event) => setBuilder((current) => ({ ...current, reportTitle: event.target.value }))} value={builder.reportTitle} />
              <div className="md:col-span-2 flex flex-wrap gap-3">
                <Button onClick={handlePreview} size="lg" type="button">{tr("reportsPage.previewReport")}</Button>
                <Button onClick={() => downloadExport(builder)} size="lg" type="button" variant="secondary">{tr("reportsPage.exportNow")}</Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader eyebrow={tr("reportsPage.savePreset")} title={tr("reportsPage.savedReportConfiguration")} />
            <CardContent className="space-y-4">
              <Input label={tr("reportsPage.reportName")} onChange={(event) => setSaveForm((current) => ({ ...current, reportName: event.target.value }))} value={saveForm.reportName} />
              <Input label={tr("reportsPage.description")} onChange={(event) => setSaveForm((current) => ({ ...current, description: event.target.value }))} value={saveForm.description} />
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("reportsPage.visibility")}</span>
                <select
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm"
                  onChange={(event) => setSaveForm((current) => ({ ...current, visibility: event.target.value }))}
                  value={saveForm.visibility}
                >
                  <option value="private">{tr("reportsPage.private")}</option>
                  <option value="role">{tr("reportsPage.role")}</option>
                  <option value="organization">{tr("reportsPage.organization")}</option>
                </select>
              </label>
              <Button onClick={handleSavePreset} size="lg" type="button">{tr("reportsPage.savePreset2")}</Button>
            </CardContent>
          </Card>
        </section>
      ) : null}

      {activeTab === "saved" ? (
        <Card>
          <CardHeader eyebrow={tr("reportsPage.presets")} title={tr("reportsPage.savedReports")} />
          <CardContent>
            <DataTable
              columns={[
                { key: "reportName", get label() { return tr("reportsPage.report"); } },
                { key: "module", get label() { return tr("reportsPage.module"); } },
                { key: "visibility", get label() { return tr("reportsPage.visibility"); }, render: (value) => <Badge tone="info">{codeLabel(value)}</Badge> },
                { key: "updatedAt", get label() { return tr("reportsPage.updated"); }, render: (value) => new Date(value).toLocaleString(currentLocale()) },
                {
                  key: "actions",
                  get label() { return tr("reportsPage.actions"); },
                  render: (_value, row) => (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        onClick={() => {
                          setBuilder({
                            ...row.filters,
                            module: row.module,
                            fields: row.columns,
                            exportFormat: row.exportFormat,
                            chartType: row.chartType,
                            sortingField: row.sorting?.field || "",
                            sortingDirection: row.sorting?.direction || "desc",
                            reportTitle: row.reportName,
                          });
                          setActiveTab("builder");
                        }}
                        size="sm"
                        type="button"
                      >
                        {tr("reportsPage.load")}
                      </Button>
                      <Button
                        onClick={async () => {
                          await api.delete(`/reports/saved/${row._id}`);
                          await loadReportMeta();
                        }}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        {tr("reportsPage.delete")}
                      </Button>
                    </div>
                  ),
                },
              ]}
              rows={savedReports}
            />
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "preview" ? (
        <Card>
          <CardHeader eyebrow={tr("reportsPage.preview")} title={builder.reportTitle} />
          <CardContent className="space-y-4">
            {preview ? (
              <>
                <Badge tone="success">{codeLabel(preview.module)}</Badge>
                <DataTable columns={preview.columns.map((column) => ({ key: column, label: fieldLabel(column) }))} rows={preview.rows} />
              </>
            ) : (
              <p className="text-sm text-[var(--color-foreground-muted)]">{tr("reportsPage.generatePreviewFromCustom")}</p>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
