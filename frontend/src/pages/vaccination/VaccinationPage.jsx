import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { api, saving } from "../../services/api";
import { Badge } from "../../components/ui/Badge";
import { PatientIdField } from "../../components/patients/PatientPicker";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { DataTable } from "../../components/ui/DataTable";
import { Input } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatCard } from "../../components/ui/StatCard";
import { Tabs } from "../../components/ui/Tabs";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { currentLocale, tr, codeLabel } from "../../i18n";

function VaccineForm({ onCreated }) {
  const [form, setForm] = useState({ vaccineName: "", diseaseProtected: "", manufacturer: "", route: "IM", dosage: "0.5ml" });

  async function handleSubmit(event) {
    event.preventDefault();
    await saving.post("/vaccination/vaccines", form);
    setForm({ vaccineName: "", diseaseProtected: "", manufacturer: "", route: "IM", dosage: "0.5ml" });
    await onCreated();
  }

  return (
    <Card>
      <CardHeader eyebrow={tr("vaccinationPage.catalogue")} title={tr("vaccinationPage.addVaccine")} />
      <CardContent>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
          <Input label={tr("vaccinationPage.vaccineName")} onChange={(event) => setForm((current) => ({ ...current, vaccineName: event.target.value }))} value={form.vaccineName} />
          <Input label={tr("vaccinationPage.diseaseProtected")} onChange={(event) => setForm((current) => ({ ...current, diseaseProtected: event.target.value }))} value={form.diseaseProtected} />
          <Input label={tr("vaccinationPage.manufacturer")} onChange={(event) => setForm((current) => ({ ...current, manufacturer: event.target.value }))} value={form.manufacturer} />
          <Input label={tr("vaccinationPage.route")} onChange={(event) => setForm((current) => ({ ...current, route: event.target.value }))} value={form.route} />
          <div className="md:col-span-2">
            <Button size="lg" type="submit">{tr("vaccinationPage.createVaccine")}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function VaccinationWorkspace({ vaccines, schedules, onUpdated }) {
  const [history, setHistory] = useState([]);
  const [due, setDue] = useState([]);
  const [batches, setBatches] = useState([]);
  const [form, setForm] = useState({
    patientId: "",
    vaccineId: "",
    batchId: "",
    doseNumber: 1,
    route: "IM",
    site: "Left Arm",
    scheduleId: "",
  });

  useEffect(() => {
    if (!form.patientId) {
      setHistory([]);
      setDue([]);
      return;
    }
    async function loadPatientVaccinationData() {
      const [historyResponse, dueResponse] = await Promise.all([
        api.get(`/vaccination/patients/${form.patientId}`),
        api.get(`/vaccination/patients/${form.patientId}/due`),
      ]);
      setHistory(historyResponse.data.data.history);
      setDue(dueResponse.data.data);
    }
    loadPatientVaccinationData();
  }, [form.patientId]);

  useEffect(() => {
    async function loadVaccineBatches() {
      if (!form.vaccineId) {
        setBatches([]);
        return;
      }
      const batchesResponse = await api.get("/vaccination/batches", { params: { vaccineId: form.vaccineId } });
      setBatches(batchesResponse.data.data);
    }
    loadVaccineBatches();
  }, [form.vaccineId]);

  return (
    <section className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
      <Card>
        <CardHeader eyebrow={tr("vaccinationPage.patientSearch")} title={tr("vaccinationPage.searchVaccinationProfile")} />
        <CardContent className="space-y-4">
          <PatientIdField onChange={(patientId) => setForm((current) => ({ ...current, patientId }))} value={form.patientId} />
          <div className="rounded-xl border border-[var(--color-border)] p-4">
            <h4 className="font-semibold text-[var(--color-foreground)]">{tr("vaccinationPage.dueVaccines")}</h4>
            <div className="mt-3 space-y-2">
              {due.map((item) => (
                <div key={`${item.scheduleId}-${item.doseNumber}`} className="rounded-2xl border border-[var(--color-border)] p-3">
                  <p className="font-medium text-[var(--color-foreground)]">{tr("profile.vaccineDose", { vaccine: item.vaccineName, dose: item.doseNumber })}</p>
                  <p className="mt-1 text-sm text-[var(--color-foreground-muted)]">{tr("vaccinationPage.due")}: {new Date(item.dueDate).toLocaleDateString(currentLocale())}</p>
                  <Badge tone={item.overdue ? "danger" : "warning"}>{item.overdue ? codeLabel("overdue") : tr("vaccinationPage.due")}</Badge>
                </div>
              ))}
              {due.length === 0 ? <p className="text-sm text-[var(--color-foreground-muted)]">{tr("vaccinationPage.noDueVaccinesFound")}</p> : null}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--color-border)] p-4">
            <h4 className="font-semibold text-[var(--color-foreground)]">{tr("vaccinationPage.recentHistory")}</h4>
            <div className="mt-3 space-y-2">
              {history.map((record) => (
                <div key={record._id} className="rounded-2xl border border-[var(--color-border)] p-3">
                  <p className="font-medium text-[var(--color-foreground)]">{tr("profile.vaccineDose", { vaccine: record.vaccineRef?.vaccineName, dose: record.doseNumber })}</p>
                  <p className="mt-1 text-sm text-[var(--color-foreground-muted)]">{new Date(record.administeredDate).toLocaleDateString(currentLocale())} • {record.certificateNumber}</p>
                </div>
              ))}
              {history.length === 0 ? <p className="text-sm text-[var(--color-foreground-muted)]">{tr("vaccinationPage.noVaccinationHistoryLoaded")}</p> : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader eyebrow={tr("vaccinationPage.administration")} title={tr("vaccinationPage.recordVaccination")} />
        <CardContent>
          <form
            className="grid gap-4 md:grid-cols-2"
            onSubmit={async (event) => {
              event.preventDefault();
              await saving.post("/vaccination/administer", form);
              setForm({ patientId: "", vaccineId: "", batchId: "", doseNumber: 1, route: "IM", site: "Left Arm", scheduleId: "" });
              setHistory([]);
              setDue([]);
              await onUpdated();
            }}
          >
            <PatientIdField onChange={(patientId) => setForm((current) => ({ ...current, patientId }))} value={form.patientId} />
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("vaccinationPage.vaccine")}</span>
              <select
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm"
                onChange={(event) => setForm((current) => ({ ...current, vaccineId: event.target.value }))}
                value={form.vaccineId}
              >
                <option value="">{tr("vaccinationPage.selectVaccine")}</option>
                {vaccines.map((vaccine) => (
                  <option key={vaccine._id} value={vaccine._id}>{vaccine.vaccineName}</option>
                ))}
              </select>
            </label>
            <Input label={tr("vaccinationPage.doseNumber")} onChange={(event) => setForm((current) => ({ ...current, doseNumber: Number(event.target.value) }))} type="number" value={form.doseNumber} />
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("vaccinationPage.schedule")}</span>
              <select
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm"
                onChange={(event) => setForm((current) => ({ ...current, scheduleId: event.target.value }))}
                value={form.scheduleId}
              >
                <option value="">{tr("vaccinationPage.selectSchedule")}</option>
                {schedules.filter((schedule) => !form.vaccineId || schedule.vaccineRef === form.vaccineId || schedule.vaccineRef?._id === form.vaccineId).map((schedule) => (
                  <option key={schedule._id} value={schedule._id}>{schedule.scheduleName}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("vaccinationPage.batch")}</span>
              <select
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm"
                onChange={(event) => setForm((current) => ({ ...current, batchId: event.target.value }))}
                value={form.batchId}
              >
                <option value="">{tr("vaccinationPage.selectBatch")}</option>
                {batches.map((batch) => (
                  <option key={batch._id} value={batch._id}>{batch.batchNumber} • {batch.risk}</option>
                ))}
              </select>
            </label>
            <Input label={tr("vaccinationPage.route")} onChange={(event) => setForm((current) => ({ ...current, route: event.target.value }))} value={form.route} />
            <Input label={tr("vaccinationPage.site")} onChange={(event) => setForm((current) => ({ ...current, site: event.target.value }))} value={form.site} />
            <div className="md:col-span-2">
              <Button size="lg" type="submit">{tr("vaccinationPage.recordVaccination")}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}

export function VaccinationPage() {
  const location = useLocation();
  const [tab, setTab] = useState("dashboard");
  const [vaccines, setVaccines] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [coverage, setCoverage] = useState(null);
  const [alerts, setAlerts] = useState([]);

  async function loadAll() {
    const [vaccinesResponse, schedulesResponse, coverageResponse, alertsResponse] = await Promise.all([
      api.get("/vaccination/vaccines"),
      api.get("/vaccination/schedules"),
      api.get("/vaccination/coverage"),
      api.get("/vaccination/alerts"),
    ]);
    setVaccines(vaccinesResponse.data.data);
    setSchedules(schedulesResponse.data.data);
    setCoverage(coverageResponse.data.data);
    setAlerts(alertsResponse.data.data);
  }

  useEffect(() => {
    loadAll();
  }, []);

  const statCards = coverage
    ? [
        { get label() { return tr("vaccinationPage.administrations"); }, value: String(coverage.totalAdministrations), get detail() { return tr("vaccinationPage.allRecordedDoses"); }, accent: "linear-gradient(135deg,#2E7D32,#6bd388)" },
        { get label() { return tr("vaccinationPage.today"); }, value: String(coverage.administeredToday), get detail() { return tr("vaccinationPage.recordedToday"); }, accent: "linear-gradient(135deg,#00879a,#6bd8e2)" },
        { get label() { return tr("vaccinationPage.villages"); }, value: String(Object.keys(coverage.byVillage || {}).length), get detail() { return tr("vaccinationPage.coverageAreas"); }, accent: "linear-gradient(135deg,#d89812,#f7d27d)" },
        { get label() { return tr("vaccinationPage.alerts"); }, value: String(alerts.length), get detail() { return tr("vaccinationPage.batchAttention"); }, accent: "linear-gradient(135deg,#c83f3f,#f6a09e)" },
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={getBreadcrumbs(location.pathname)}
        description={tr("vaccinationPage.vaccineCatalogueDueTracking")}
        eyebrow={tr("vaccinationPage.vaccination")}
        title={tr("vaccinationPage.vaccinationOperations")}
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {statCards.map((item) => (
          <StatCard accent={item.accent} detail={item.detail} key={item.label} label={item.label} value={item.value} />
        ))}
      </section>

      <Tabs
        items={[
          { get label() { return tr("vaccinationPage.dashboard"); }, value: "dashboard" },
          { get label() { return tr("vaccinationPage.administer"); }, value: "administer" },
          { get label() { return tr("vaccinationPage.alerts"); }, value: "alerts" },
        ]}
        onChange={setTab}
        value={tab}
      />

      {tab === "dashboard" ? (
        <section className="grid gap-6 xl:grid-cols-2">
          <VaccineForm onCreated={loadAll} />
          <Card>
            <CardHeader eyebrow={tr("vaccinationPage.coverage")} title={tr("vaccinationPage.villageWiseVaccineCoverage")} />
            <CardContent>
              <DataTable
                columns={[
                  { key: "village", get label() { return tr("vaccinationPage.village"); } },
                  { key: "count", get label() { return tr("vaccinationPage.administrations"); } },
                ]}
                rows={Object.entries(coverage?.byVillage || {}).map(([village, count]) => ({ village, count }))}
              />
            </CardContent>
          </Card>
        </section>
      ) : null}

      {tab === "administer" ? <VaccinationWorkspace onUpdated={loadAll} schedules={schedules} vaccines={vaccines} /> : null}

      {tab === "alerts" ? (
        <Card>
          <CardHeader eyebrow={tr("vaccinationPage.stockAlerts")} title={tr("vaccinationPage.vaccineBatchAttentionList")} />
          <CardContent>
            <DataTable
              columns={[
                { key: "batchNumber", get label() { return tr("vaccinationPage.batch"); } },
                { key: "risk", get label() { return tr("vaccinationPage.risk"); }, render: (value) => <Badge tone={value === "expired" ? "danger" : "warning"}>{codeLabel(value)}</Badge> },
                { key: "availableQuantity", get label() { return tr("vaccinationPage.available"); } },
                { key: "expiryDate", get label() { return tr("vaccinationPage.expiry"); }, render: (value) => new Date(value).toLocaleDateString(currentLocale()) },
              ]}
              rows={alerts}
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
