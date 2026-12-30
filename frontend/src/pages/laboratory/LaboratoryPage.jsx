import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { api, saving } from "../../services/api";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { DataTable } from "../../components/ui/DataTable";
import { Input } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatCard } from "../../components/ui/StatCard";
import { Tabs } from "../../components/ui/Tabs";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { tr } from "../../i18n";
import { n } from "../../utils/names";
import { useTranslation } from "react-i18next";

function CatalogueForm({ onCreated }) {
  const [form, setForm] = useState({ testCode: "", testName: "", category: "hematology", specimenType: "Blood" });

  async function handleSubmit(event) {
    event.preventDefault();
    await saving.post("/laboratory/tests", form);
    setForm({ testCode: "", testName: "", category: "hematology", specimenType: "Blood" });
    await onCreated();
  }

  return (
    <Card>
      <CardHeader eyebrow={tr("labPage.catalogue")} title={tr("labPage.addLabTest")} />
      <CardContent>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
          <Input label={tr("labPage.testCode")} onChange={(event) => setForm((current) => ({ ...current, testCode: event.target.value }))} value={form.testCode} />
          <Input label={tr("labPage.testName")} onChange={(event) => setForm((current) => ({ ...current, testName: event.target.value }))} value={form.testName} />
          <Input label={tr("labPage.category")} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))} value={form.category} />
          <Input label={tr("labPage.specimenType")} onChange={(event) => setForm((current) => ({ ...current, specimenType: event.target.value }))} value={form.specimenType} />
          <div className="md:col-span-2">
            <Button size="lg" type="submit">{tr("labPage.createTest")}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function LabRequestWorkspace({ request, onUpdated }) {
  const [resultForm, setResultForm] = useState({
    parameterName: "Result",
    value: "",
    unit: "",
    referenceRange: "",
    flag: "not_applicable",
    interpretation: "",
    criticalFlag: false,
    criticalReason: "",
  });

  if (!request) {
    return (
      <Card>
        <CardHeader eyebrow={tr("labPage.processing")} title={tr("labPage.labRequestWorkspace")} />
        <CardContent>
          <p className="text-sm text-[var(--color-foreground-muted)]">{tr("labPage.selectLabRequestAcknowledge")}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        description={`${n(request.patientName) || ""} ${request.patientId} • ${n(request.doctorName) || tr("labPage.doctorAssigned")}`}
        eyebrow={request.requestNumber}
        title={tr("labPage.processLabRequest")}
      />
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {["requested"].includes(request.status) ? (
            <Button onClick={async () => { await saving.post(`/laboratory/requests/${request._id}/acknowledge`); await onUpdated(); }} size="sm" type="button">{tr("labPage.acknowledge")}</Button>
          ) : null}
          {["acknowledged", "sample_pending", "recollection_required"].includes(request.status) ? (
            <Button onClick={async () => { await saving.post(`/laboratory/requests/${request._id}/collect-sample`, { specimenType: "Blood", collectionLocation: "Main Lab" }); await onUpdated(); }} size="sm" type="button">{tr("labPage.collectSample")}</Button>
          ) : null}
          {["sample_collected"].includes(request.status) ? (
            <Button onClick={async () => { await saving.post(`/laboratory/requests/${request._id}/start-processing`); await onUpdated(); }} size="sm" type="button">{tr("labPage.startProcessing")}</Button>
          ) : null}
          {["completed"].includes(request.status) ? (
            <Button onClick={async () => { await saving.post(`/laboratory/requests/${request._id}/verify`); await onUpdated(); }} size="sm" type="button">{tr("labPage.verify")}</Button>
          ) : null}
        </div>

        {request.status === "processing" ? null : <p className="text-sm text-fg-secondary">{tr("labPage.resultWhenProcessing")}</p>}
        <form
          className={request.status === "processing" ? "grid gap-4 md:grid-cols-2" : "hidden"}
          onSubmit={async (event) => {
            event.preventDefault();
            await saving.post(`/laboratory/requests/${request._id}/enter-result`, {
              parameters: [
                {
                  name: resultForm.parameterName,
                  value: resultForm.value,
                  unit: resultForm.unit,
                  referenceRange: resultForm.referenceRange,
                  flag: resultForm.flag,
                },
              ],
              interpretation: resultForm.interpretation,
              criticalFlag: resultForm.criticalFlag,
              criticalReason: resultForm.criticalReason,
            });
            setResultForm({
              parameterName: "Result",
              value: "",
              unit: "",
              referenceRange: "",
              flag: "not_applicable",
              interpretation: "",
              criticalFlag: false,
              criticalReason: "",
            });
            await onUpdated();
          }}
        >
          <Input label={tr("labPage.parameter")} onChange={(event) => setResultForm((current) => ({ ...current, parameterName: event.target.value }))} value={resultForm.parameterName} />
          <Input label={tr("labPage.value")} onChange={(event) => setResultForm((current) => ({ ...current, value: event.target.value }))} value={resultForm.value} />
          <Input label={tr("labPage.unit")} onChange={(event) => setResultForm((current) => ({ ...current, unit: event.target.value }))} value={resultForm.unit} />
          <Input label={tr("labPage.referenceRange")} onChange={(event) => setResultForm((current) => ({ ...current, referenceRange: event.target.value }))} value={resultForm.referenceRange} />
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("labPage.flag")}</span>
            <select
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm"
              onChange={(event) => setResultForm((current) => ({ ...current, flag: event.target.value }))}
              value={resultForm.flag}
            >
              <option value="not_applicable">{tr("labPage.notApplicable")}</option>
              <option value="normal">{tr("labPage.normal")}</option>
              <option value="low">{tr("labPage.low")}</option>
              <option value="high">{tr("labPage.high")}</option>
              <option value="critical">{tr("labPage.critical")}</option>
            </select>
          </label>
          <Input label={tr("labPage.interpretation")} onChange={(event) => setResultForm((current) => ({ ...current, interpretation: event.target.value }))} value={resultForm.interpretation} />
          <label className="mt-8 flex items-center gap-3 text-sm text-[var(--color-foreground-muted)]">
            <input checked={resultForm.criticalFlag} onChange={(event) => setResultForm((current) => ({ ...current, criticalFlag: event.target.checked }))} type="checkbox" />
            {tr("labPage.markAsCritical")}
          </label>
          <div className="md:col-span-2">
            <Input label={tr("labPage.criticalReason")} onChange={(event) => setResultForm((current) => ({ ...current, criticalReason: event.target.value }))} value={resultForm.criticalReason} />
          </div>
          <div className="md:col-span-2">
            <Button size="lg" type="submit">{tr("labPage.saveResult")}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export function LaboratoryPage() {
  useTranslation(); // draws again when Tamil names arrive
  const location = useLocation();
  const [tab, setTab] = useState("requests");
  const [requests, setRequests] = useState([]);
  const [tests, setTests] = useState([]);
  const [stats, setStats] = useState(null);
  const [selectedRequestId, setSelectedRequestId] = useState("");

  async function loadAll() {
    const [requestsResponse, testsResponse, statsResponse] = await Promise.all([
      api.get("/laboratory/requests"),
      api.get("/laboratory/tests"),
      api.get("/laboratory/stats/daily"),
    ]);
    setRequests(requestsResponse.data.data);
    setTests(testsResponse.data.data);
    setStats(statsResponse.data.data);
  }

  useEffect(() => {
    loadAll();
  }, []);

  const selectedRequest = useMemo(
    () => requests.find((item) => item._id === selectedRequestId) || requests[0] || null,
    [requests, selectedRequestId],
  );

  const statCards = stats
    ? [
        { get label() { return tr("labPage.requests"); }, value: String(stats.requested), get detail() { return tr("labPage.todaySLoad"); }, accent: "linear-gradient(135deg,#2E7D32,#6bd388)" },
        { get label() { return tr("labPage.samplesPending"); }, value: String(stats.samplesPending), get detail() { return tr("labPage.needCollection"); }, accent: "linear-gradient(135deg,#00879a,#6bd8e2)" },
        { get label() { return tr("labPage.processing"); }, value: String(stats.processing), get detail() { return tr("labPage.activeTests"); }, accent: "linear-gradient(135deg,#d89812,#f7d27d)" },
        { get label() { return tr("labPage.critical"); }, value: String(stats.criticalResults), get detail() { return tr("labPage.needEscalation"); }, accent: "linear-gradient(135deg,#c83f3f,#f6a09e)" },
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={getBreadcrumbs(location.pathname)}
        description={tr("labPage.labRequestProcessingSample")}
        eyebrow={tr("labPage.laboratory")}
        title={tr("labPage.laboratoryOperations")}
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {statCards.map((item) => (
          <StatCard accent={item.accent} detail={item.detail} key={item.label} label={item.label} value={item.value} />
        ))}
      </section>

      <Tabs
        items={[
          { get label() { return tr("labPage.requests"); }, value: "requests" },
          { get label() { return tr("labPage.catalogue"); }, value: "catalogue" },
        ]}
        onChange={setTab}
        value={tab}
      />

      {tab === "requests" ? (
        <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <Card>
            <CardHeader eyebrow={tr("labPage.queue")} title={tr("labPage.incomingLabRequests")} />
            <CardContent className="space-y-3">
              {requests.map((request) => (
                <button
                  className={`block w-full rounded-xl border p-4 text-left ${
                    selectedRequest?._id === request._id ? "border-[var(--color-brand)] bg-[var(--color-surface-elevated)]" : "border-[var(--color-border)]"
                  }`}
                  key={request._id}
                  onClick={() => setSelectedRequestId(request._id)}
                  type="button"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-[var(--color-foreground-muted)]">{request.requestNumber}</p>
                      <h3 className="mt-1 font-semibold text-[var(--color-foreground)]">{n(request.patientName) || request.patientId}</h3>
                      <p className="mt-1 text-sm text-[var(--color-foreground-muted)]">{request.tests?.map((test) => test.testName).join(", ")}</p>
                    </div>
                    <Badge tone={request.priority === "emergency" ? "danger" : request.priority === "urgent" ? "warning" : "info"}>
                      {request.status}
                    </Badge>
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>
          <LabRequestWorkspace onUpdated={loadAll} request={selectedRequest} />
        </section>
      ) : null}

      {tab === "catalogue" ? (
        <section className="grid gap-6 xl:grid-cols-2">
          <CatalogueForm onCreated={loadAll} />
          <Card>
            <CardHeader eyebrow={tr("labPage.configuredTests")} title={tr("labPage.activeTestCatalogue")} />
            <CardContent>
              <DataTable
                columns={[
                  { key: "testCode", get label() { return tr("labPage.code"); } },
                  { key: "testName", get label() { return tr("labPage.test"); } },
                  { key: "category", get label() { return tr("labPage.category"); } },
                  { key: "specimenType", get label() { return tr("labPage.specimen"); } },
                ]}
                rows={tests}
              />
            </CardContent>
          </Card>
        </section>
      ) : null}
    </div>
  );
}
