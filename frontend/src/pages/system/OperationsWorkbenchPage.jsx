import { useEffect, useMemo, useState } from "react";
import { FiAlertTriangle, FiArrowUpRight, FiCheckCircle, FiSearch } from "react-icons/fi";
import { Link, useLocation } from "react-router-dom";
import { api, saving } from "../../services/api";
import { Badge } from "../../components/ui/Badge";
import { PatientIdField } from "../../components/patients/PatientPicker";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { DataTable } from "../../components/ui/DataTable";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatCard } from "../../components/ui/StatCard";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { currentLocale, tr, codeLabel } from "../../i18n";
import { n } from "../../utils/names";

function toneForSeverity(value) {
  if (value === "critical" || value === "high") {
    return "danger";
  }
  if (value === "medium") {
    return "warning";
  }
  if (value === "resolved" || value === "completed" || value === "valid") {
    return "success";
  }
  return "info";
}

function toneForStatus(value) {
  if (value === "resolved" || value === "completed" || value === "valid") {
    return "success";
  }
  if (value === "acknowledged" || value === "in_progress") {
    return "warning";
  }
  if (value === "missed" || value === "invalid" || value === "revoked") {
    return "danger";
  }
  return "info";
}

function formatDate(value) {
  if (!value) {
    return "Pending";
  }
  return new Date(value).toLocaleString(currentLocale(), {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function parseMembers(text) {
  return text
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [patientId, relationship = "other"] = entry.split(":").map((part) => part.trim());
      return { patientId, name: patientId, relationship: relationship || "other" };
    });
}

function OperationsPageScaffold({ title, eyebrow, description, actions, children }) {
  const location = useLocation();

  return (
    <div className="space-y-6">
      <PageHeader
        actions={actions}
        breadcrumbs={getBreadcrumbs(location.pathname)}
        description={description}
        eyebrow={eyebrow}
        title={title}
      />
      {children}
    </div>
  );
}

export function CommandCenterPage() {
  const [summary, setSummary] = useState({ operations: {} });
  const [alerts, setAlerts] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [handovers, setHandovers] = useState([]);
  const [dataQuality, setDataQuality] = useState([]);

  useEffect(() => {
    async function load() {
      try {
        const [summaryResponse, alertsResponse, followUpsResponse, handoversResponse, qualityResponse] = await Promise.all([
          api.get("/dashboard/summary"),
          api.get("/operations/alerts"),
          api.get("/operations/follow-up-tasks"),
          api.get("/operations/shift-handovers"),
          api.get("/operations/data-quality"),
        ]);
        setSummary(summaryResponse.data.data);
        setAlerts(alertsResponse.data.data);
        setFollowUps(followUpsResponse.data.data);
        setHandovers(handoversResponse.data.data);
        setDataQuality(qualityResponse.data.data);
      } catch {
        setSummary({ operations: {} });
        setAlerts([]);
        setFollowUps([]);
        setHandovers([]);
        setDataQuality([]);
      }
    }

    load();
  }, []);

  const overviewCards = useMemo(
    () => [
      { get label() { return tr("operationsPage.openAlerts"); }, value: String(alerts.filter((item) => item.status !== "resolved").length), get detail() { return tr("operationsPage.operationalRisksEscalations"); }, accent: "linear-gradient(135deg,#c83f3f,#f6a09e)" },
      { get label() { return tr("operationsPage.followUps"); }, value: String(followUps.filter((item) => item.status !== "completed").length), get detail() { return tr("operationsPage.communityCareTasksStill"); }, accent: "linear-gradient(135deg,#d89812,#f7d27d)" },
      { get label() { return tr("operationsPage.handovers"); }, value: String(handovers.filter((item) => item.status !== "resolved").length), get detail() { return tr("operationsPage.shiftContinuityItemsProgress"); }, accent: "linear-gradient(135deg,#00879a,#6bd8e2)" },
      { get label() { return tr("operationsPage.dataQuality"); }, value: String(dataQuality.length), get detail() { return tr("operationsPage.recordsNeedingCleanup"); }, accent: "linear-gradient(135deg,#2E7D32,#6bd388)" },
    ],
    [alerts, dataQuality.length, followUps, handovers],
  );

  return (
    <OperationsPageScaffold
      actions={
        <div className="flex flex-wrap gap-3">
          <Link to="/operations/alerts"><Button size="md" type="button" variant="secondary">{tr("operationsPage.openAlerts")}</Button></Link>
          <Link to="/operations/follow-ups"><Button size="md" type="button">{tr("operationsPage.reviewFollowUps")}</Button></Link>
        </div>
      }
      description={tr("operationsPage.livePhcOperationsLayer")}
      eyebrow={tr("operationsPage.todayPhc")}
      title={tr("operationsPage.operationsCommandCenter")}
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {overviewCards.map((item) => (
          <StatCard accent={item.accent} detail={item.detail} key={item.label} label={item.label} value={item.value} />
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader eyebrow={tr("operationsPage.immediateAttention")} title={tr("operationsPage.topOperationalAlerts")} />
          <CardContent className="space-y-3">
            {alerts.slice(0, 5).map((alert) => (
              <div className="rounded-xl border border-[var(--color-border)] p-4" key={alert.alertNumber}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--color-foreground)]">{alert.title}</p>
                    <p className="mt-1 text-sm text-[var(--color-foreground-muted)]">{alert.description || tr("operationsPage.noAdditionalDetailProvided")}</p>
                  </div>
                  <Badge tone={toneForSeverity(alert.severity)}>{codeLabel(alert.severity)}</Badge>
                </div>
              </div>
            ))}
            {!alerts.length ? <EmptyState description={tr("operationsPage.alertsWillAppearHere")} title={tr("operationsPage.noActiveAlerts")} /> : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader eyebrow={tr("operationsPage.liveSnapshot")} title={tr("operationsPage.facilityActivitySummary")} />
          <CardContent className="grid gap-3">
            <div className="rounded-xl border border-[var(--color-border)] p-4">
              <p className="text-sm text-[var(--color-foreground-muted)]">{tr("operationsPage.todaySVisits")}</p>
              <p className="mt-2 text-2xl font-semibold text-[var(--color-foreground)]">{summary.operations?.todaysVisits ?? 0}</p>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] p-4">
              <p className="text-sm text-[var(--color-foreground-muted)]">{tr("operationsPage.criticalLabs")}</p>
              <p className="mt-2 text-2xl font-semibold text-[var(--color-foreground)]">{summary.operations?.criticalLabResults ?? 0}</p>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] p-4">
              <p className="text-sm text-[var(--color-foreground-muted)]">{tr("operationsPage.lowMedicineStock")}</p>
              <p className="mt-2 text-2xl font-semibold text-[var(--color-foreground)]">{summary.operations?.lowMedicineBatches ?? 0}</p>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader eyebrow={tr("operationsPage.followUpBoard")} title={tr("operationsPage.tasksDueNow")} />
          <CardContent>
            <DataTable
              columns={[
                { key: "patientName", get label() { return tr("operationsPage.patient"); } },
                { key: "category", get label() { return tr("operationsPage.category"); } },
                { key: "dueDate", get label() { return tr("operationsPage.due"); }, render: (value) => formatDate(value) },
                { key: "status", get label() { return tr("operationsPage.status"); }, render: (value) => <Badge tone={toneForStatus(value)}>{codeLabel(value)}</Badge> },
              ]}
              rows={followUps.slice(0, 6)}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader eyebrow={tr("operationsPage.dataQuality2")} title={tr("operationsPage.recordsNeedReview")} />
          <CardContent>
            <DataTable
              columns={[
                { key: "module", get label() { return tr("operationsPage.module"); } },
                { key: "record", get label() { return tr("operationsPage.record"); } },
                { key: "problem", get label() { return tr("operationsPage.problem"); } },
                { key: "severity", get label() { return tr("operationsPage.severity"); }, render: (value) => <Badge tone={toneForSeverity(value)}>{codeLabel(value)}</Badge> },
              ]}
              rows={dataQuality.slice(0, 8).map((item, index) => ({ id: `${item.record}-${index}`, ...item }))}
            />
          </CardContent>
        </Card>
      </section>
    </OperationsPageScaffold>
  );
}

export function HouseholdsPage() {
  const [households, setHouseholds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [formState, setFormState] = useState({
    familyName: "",
    village: "",
    address: "",
    headOfHousehold: "",
    contactNumber: "",
    assignedHealthWorkerName: "",
    notes: "",
    members: "",
  });

  async function loadHouseholds() {
    try {
      const response = await api.get("/operations/households");
      setHouseholds(response.data.data);
    } catch {
      setHouseholds([]);
    }
  }

  useEffect(() => {
    loadHouseholds();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setErrorMessage("");

    try {
      await saving.post("/operations/households", {
        ...formState,
        members: parseMembers(formState.members),
      });
      setFormState({
        familyName: "",
        village: "",
        address: "",
        headOfHousehold: "",
        contactNumber: "",
        assignedHealthWorkerName: "",
        notes: "",
        members: "",
      });
      await loadHouseholds();
    } catch (error) {
      setErrorMessage(error.response?.data?.message || tr("operationsPage.unableCreateHousehold"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <OperationsPageScaffold description={tr("operationsPage.groupFamilyMembersInto")} eyebrow={tr("operationsPage.households")} title={tr("operationsPage.householdHealthRegistry")}>
      <section className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <Card>
          <CardHeader eyebrow={tr("operationsPage.createHousehold")} title={tr("operationsPage.registerFamilyCluster")} />
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <Input label={tr("operationsPage.familyName")} onChange={(event) => setFormState((current) => ({ ...current, familyName: event.target.value }))} value={formState.familyName} />
              <Input label={tr("operationsPage.village")} onChange={(event) => setFormState((current) => ({ ...current, village: event.target.value }))} value={formState.village} />
              <Input label={tr("operationsPage.address")} onChange={(event) => setFormState((current) => ({ ...current, address: event.target.value }))} value={formState.address} />
              <Input label={tr("operationsPage.headHousehold")} onChange={(event) => setFormState((current) => ({ ...current, headOfHousehold: event.target.value }))} value={formState.headOfHousehold} />
              <Input label={tr("operationsPage.contactNumber")} onChange={(event) => setFormState((current) => ({ ...current, contactNumber: event.target.value }))} value={formState.contactNumber} />
              <Input label={tr("operationsPage.assignedWorker")} onChange={(event) => setFormState((current) => ({ ...current, assignedHealthWorkerName: event.target.value }))} value={formState.assignedHealthWorkerName} />
              <Input hint={tr("operationsPage.usePatientidRelationshipSeparated")} label={tr("operationsPage.members")} onChange={(event) => setFormState((current) => ({ ...current, members: event.target.value }))} value={formState.members} />
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("operationsPage.notes")}</span>
                <textarea className="min-h-28 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm" onChange={(event) => setFormState((current) => ({ ...current, notes: event.target.value }))} value={formState.notes} />
              </label>
              {errorMessage ? <p className="text-sm text-[var(--color-danger)]">{errorMessage}</p> : null}
              <Button size="lg" type="submit">{saving ? tr("operationsPage.saving") : tr("operationsPage.createHousehold2")}</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader eyebrow={tr("operationsPage.registry")} title={tr("operationsPage.existingHouseholds")} />
          <CardContent>
            <DataTable
              columns={[
                { key: "householdId", get label() { return tr("operationsPage.id"); } },
                { key: "familyName", get label() { return tr("operationsPage.family"); } },
                { key: "village", get label() { return tr("operationsPage.village"); } },
                { key: "headOfHousehold", get label() { return tr("operationsPage.head"); } },
                { key: "memberCount", get label() { return tr("operationsPage.members"); } },
              ]}
              rows={households.map((item) => ({ ...item, memberCount: item.members?.length ?? 0 }))}
            />
          </CardContent>
        </Card>
      </section>
    </OperationsPageScaffold>
  );
}

export function FollowUpBoardPage() {
  const [tasks, setTasks] = useState([]);
  const [saving, setSaving] = useState(false);
  const [formState, setFormState] = useState({
    patientId: "",
    patientName: "",
    village: "",
    category: "due_today",
    reason: "",
    dueDate: "",
    assignedToName: "",
    assignedRole: "",
    notes: "",
  });

  async function loadTasks() {
    try {
      const response = await api.get("/operations/follow-up-tasks");
      setTasks(response.data.data);
    } catch {
      setTasks([]);
    }
  }

  useEffect(() => {
    loadTasks();
  }, []);

  async function createTask(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await saving.post("/operations/follow-up-tasks", formState);
      setFormState({
        patientId: "",
        patientName: "",
        village: "",
        category: "due_today",
        reason: "",
        dueDate: "",
        assignedToName: "",
        assignedRole: "",
        notes: "",
      });
      await loadTasks();
    } finally {
      setSaving(false);
    }
  }

  async function updateTaskStatus(taskNumber, status) {
    await saving.patch(`/operations/follow-up-tasks/${taskNumber}`, { status });
    await loadTasks();
  }

  return (
    <OperationsPageScaffold description={tr("operationsPage.trackMissedVisitsVaccination")} eyebrow={tr("operationsPage.followUpBoard2")} title={tr("operationsPage.patientFollowUpCoordination")}>
      <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader eyebrow={tr("operationsPage.newTask")} title={tr("operationsPage.createFollowUpItem")} />
          <CardContent>
            <form className="space-y-4" onSubmit={createTask}>
              <PatientIdField onChange={(patientId) => setFormState((current) => ({ ...current, patientId }))} value={formState.patientId} />
              <Input label={tr("operationsPage.patientName")} onChange={(event) => setFormState((current) => ({ ...current, patientName: event.target.value }))} value={formState.patientName} />
              <Input label={tr("operationsPage.village")} onChange={(event) => setFormState((current) => ({ ...current, village: event.target.value }))} value={formState.village} />
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("operationsPage.category")}</span>
                <select className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm" onChange={(event) => setFormState((current) => ({ ...current, category: event.target.value }))} value={formState.category}>
                  <option value="due_today">{tr("operationsPage.dueToday")}</option>
                  <option value="due_this_week">{tr("operationsPage.dueWeek")}</option>
                  <option value="overdue">{tr("operationsPage.overdue")}</option>
                  <option value="missed_once">{tr("operationsPage.missedOnce")}</option>
                  <option value="missed_multiple_times">{tr("operationsPage.missedMultipleTimes")}</option>
                  <option value="lab_review_pending">{tr("operationsPage.labReviewPending")}</option>
                  <option value="vaccination_due">{tr("operationsPage.vaccinationDue")}</option>
                  <option value="prescription_follow_up">{tr("operationsPage.prescriptionFollowUp")}</option>
                  <option value="referral_follow_up">{tr("operationsPage.referralFollowUp")}</option>
                </select>
              </label>
              <Input label={tr("operationsPage.reason")} onChange={(event) => setFormState((current) => ({ ...current, reason: event.target.value }))} value={formState.reason} />
              <Input label={tr("operationsPage.dueDate")} onChange={(event) => setFormState((current) => ({ ...current, dueDate: event.target.value }))} type="date" value={formState.dueDate} />
              <Input label={tr("operationsPage.assigned")} onChange={(event) => setFormState((current) => ({ ...current, assignedToName: event.target.value }))} value={formState.assignedToName} />
              <Input label={tr("operationsPage.assignedRole")} onChange={(event) => setFormState((current) => ({ ...current, assignedRole: event.target.value }))} value={formState.assignedRole} />
              <Input label={tr("operationsPage.notes")} onChange={(event) => setFormState((current) => ({ ...current, notes: event.target.value }))} value={formState.notes} />
              <Button size="lg" type="submit">{saving ? tr("operationsPage.saving") : tr("operationsPage.createTask")}</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader eyebrow={tr("operationsPage.taskQueue")} title={tr("operationsPage.openRecentFollowUps")} />
          <CardContent className="space-y-4">
            {tasks.length ? tasks.map((task) => (
              <div className="rounded-xl border border-[var(--color-border)] p-4" key={task.taskNumber}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--color-foreground)]">{n(task.patientName) || task.patientId || tr("operationsPage.unlinkedPatient")}</p>
                    <p className="mt-1 text-sm text-[var(--color-foreground-muted)]">{task.reason}</p>
                    <p className="mt-2 text-xs uppercase tracking-[0.14em] text-[var(--color-foreground-muted)]">{task.village || tr("operationsPage.villagePending")} | {tr("operationsPage.due")} {formatDate(task.dueDate)}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={toneForStatus(task.status)}>{codeLabel(task.status)}</Badge>
                    <Badge tone="neutral">{task.category.replaceAll("_", " ")}</Badge>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button onClick={() => updateTaskStatus(task.taskNumber, "in_progress")} size="sm" type="button" variant="secondary">{tr("operationsPage.start")}</Button>
                  <Button onClick={() => updateTaskStatus(task.taskNumber, "completed")} size="sm" type="button" variant="success">{tr("operationsPage.complete")}</Button>
                  <Button onClick={() => updateTaskStatus(task.taskNumber, "missed")} size="sm" type="button" variant="outline">{tr("operationsPage.markMissed")}</Button>
                </div>
              </div>
            )) : <EmptyState description={tr("operationsPage.createFirstOutreachClinical")} title={tr("operationsPage.noFollowUpTasks")} />}
          </CardContent>
        </Card>
      </section>
    </OperationsPageScaffold>
  );
}

export function ShiftHandoverPage() {
  const [handovers, setHandovers] = useState([]);
  const [formState, setFormState] = useState({
    title: "",
    handoverNote: "",
    priority: "medium",
    assignedPerson: "",
    expectedAction: "",
    dueTime: "",
    incomingStaffName: "",
    module: "operations",
    relatedRecordId: "",
  });

  async function loadHandovers() {
    try {
      const response = await api.get("/operations/shift-handovers");
      setHandovers(response.data.data);
    } catch {
      setHandovers([]);
    }
  }

  useEffect(() => {
    loadHandovers();
  }, []);

  async function submitHandover(event) {
    event.preventDefault();
    await saving.post("/operations/shift-handovers", formState);
    setFormState({
      title: "",
      handoverNote: "",
      priority: "medium",
      assignedPerson: "",
      expectedAction: "",
      dueTime: "",
      incomingStaffName: "",
      module: "operations",
      relatedRecordId: "",
    });
    await loadHandovers();
  }

  async function updateStatus(handoverNumber, status) {
    await saving.patch(`/operations/shift-handovers/${handoverNumber}`, { status });
    await loadHandovers();
  }

  return (
    <OperationsPageScaffold description={tr("operationsPage.handOverUnresolvedWork")} eyebrow={tr("operationsPage.shiftContinuity")} title={tr("operationsPage.shiftHandoverBoard")}>
      <section className="grid gap-6 xl:grid-cols-[0.92fr_1.08fr]">
        <Card>
          <CardHeader eyebrow={tr("operationsPage.createHandover")} title={tr("operationsPage.passCriticalWorkForward")} />
          <CardContent>
            <form className="space-y-4" onSubmit={submitHandover}>
              <Input label={tr("operationsPage.title")} onChange={(event) => setFormState((current) => ({ ...current, title: event.target.value }))} value={formState.title} />
              <Input label={tr("operationsPage.assignedPerson")} onChange={(event) => setFormState((current) => ({ ...current, assignedPerson: event.target.value }))} value={formState.assignedPerson} />
              <Input label={tr("operationsPage.incomingStaffName")} onChange={(event) => setFormState((current) => ({ ...current, incomingStaffName: event.target.value }))} value={formState.incomingStaffName} />
              <Input label={tr("operationsPage.expectedAction")} onChange={(event) => setFormState((current) => ({ ...current, expectedAction: event.target.value }))} value={formState.expectedAction} />
              <Input label={tr("operationsPage.module")} onChange={(event) => setFormState((current) => ({ ...current, module: event.target.value }))} value={formState.module} />
              <Input label={tr("operationsPage.relatedRecordId")} onChange={(event) => setFormState((current) => ({ ...current, relatedRecordId: event.target.value }))} value={formState.relatedRecordId} />
              <Input label={tr("operationsPage.dueTime")} onChange={(event) => setFormState((current) => ({ ...current, dueTime: event.target.value }))} type="datetime-local" value={formState.dueTime} />
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("operationsPage.priority")}</span>
                <select className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm" onChange={(event) => setFormState((current) => ({ ...current, priority: event.target.value }))} value={formState.priority}>
                  <option value="low">{tr("operationsPage.low")}</option>
                  <option value="medium">{tr("operationsPage.medium")}</option>
                  <option value="high">{tr("operationsPage.high")}</option>
                  <option value="critical">{tr("operationsPage.critical")}</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("operationsPage.handoverNote")}</span>
                <textarea className="min-h-28 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm" onChange={(event) => setFormState((current) => ({ ...current, handoverNote: event.target.value }))} value={formState.handoverNote} />
              </label>
              <Button size="lg" type="submit">{tr("operationsPage.createHandover2")}</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader eyebrow={tr("operationsPage.openHandovers")} title={tr("operationsPage.tasksMovingBetweenShifts")} />
          <CardContent className="space-y-4">
            {handovers.length ? handovers.map((handover) => (
              <div className="rounded-xl border border-[var(--color-border)] p-4" key={handover.handoverNumber}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--color-foreground)]">{handover.title}</p>
                    <p className="mt-1 text-sm text-[var(--color-foreground-muted)]">{handover.handoverNote || tr("operationsPage.noNoteProvided")}</p>
                    <p className="mt-2 text-xs uppercase tracking-[0.14em] text-[var(--color-foreground-muted)]">{tr("operationsPage.due")} {formatDate(handover.dueTime)} | {n(handover.assignedPerson) || tr("operationsPage.unassigned")}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={toneForSeverity(handover.priority)}>{codeLabel(handover.priority)}</Badge>
                    <Badge tone={toneForStatus(handover.status)}>{codeLabel(handover.status)}</Badge>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button onClick={() => updateStatus(handover.handoverNumber, "acknowledged")} size="sm" type="button" variant="secondary">{tr("operationsPage.acknowledge")}</Button>
                  <Button onClick={() => updateStatus(handover.handoverNumber, "resolved")} size="sm" type="button" variant="success">{tr("operationsPage.resolve")}</Button>
                </div>
              </div>
            )) : <EmptyState description={tr("operationsPage.handoversCreatedOneShift")} title={tr("operationsPage.noHandoversYet")} />}
          </CardContent>
        </Card>
      </section>
    </OperationsPageScaffold>
  );
}

export function AlertCenterPage() {
  const [alerts, setAlerts] = useState([]);
  const [dataQuality, setDataQuality] = useState([]);
  const [formState, setFormState] = useState({
    category: "data_quality",
    severity: "medium",
    title: "",
    description: "",
    sourceModule: "",
    sourceRecordId: "",
    assignedToName: "",
  });

  async function load() {
    try {
      const [alertsResponse, qualityResponse] = await Promise.all([
        api.get("/operations/alerts"),
        api.get("/operations/data-quality"),
      ]);
      setAlerts(alertsResponse.data.data);
      setDataQuality(qualityResponse.data.data);
    } catch {
      setAlerts([]);
      setDataQuality([]);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createAlert(event) {
    event.preventDefault();
    await saving.post("/operations/alerts", formState);
    setFormState({
      category: "data_quality",
      severity: "medium",
      title: "",
      description: "",
      sourceModule: "",
      sourceRecordId: "",
      assignedToName: "",
    });
    await load();
  }

  async function updateAlertStatus(alertNumber, status) {
    await saving.patch(`/operations/alerts/${alertNumber}`, { status });
    await load();
  }

  return (
    <OperationsPageScaffold description={tr("operationsPage.viewSystemGeneratedWarnings")} eyebrow={tr("operationsPage.alertCenter")} title={tr("operationsPage.operationalAlertsDataQuality")}>
      <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader eyebrow={tr("operationsPage.createAlert")} title={tr("operationsPage.raiseOperationalIssue")} />
          <CardContent>
            <form className="space-y-4" onSubmit={createAlert}>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("operationsPage.category")}</span>
                <select className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm" onChange={(event) => setFormState((current) => ({ ...current, category: event.target.value }))} value={formState.category}>
                  <option value="data_quality">{tr("operationsPage.dataQuality")}</option>
                  <option value="lab_critical">{tr("operationsPage.criticalLab")}</option>
                  <option value="low_medicine_stock">{tr("operationsPage.lowMedicineStock")}</option>
                  <option value="failed_sync">{tr("operationsPage.failedSync")}</option>
                  <option value="overdue_follow_up">{tr("operationsPage.overdueFollowUp")}</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("operationsPage.severity")}</span>
                <select className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm" onChange={(event) => setFormState((current) => ({ ...current, severity: event.target.value }))} value={formState.severity}>
                  <option value="low">{tr("operationsPage.low")}</option>
                  <option value="medium">{tr("operationsPage.medium")}</option>
                  <option value="high">{tr("operationsPage.high")}</option>
                  <option value="critical">{tr("operationsPage.critical")}</option>
                </select>
              </label>
              <Input label={tr("operationsPage.title")} onChange={(event) => setFormState((current) => ({ ...current, title: event.target.value }))} value={formState.title} />
              <Input label={tr("operationsPage.description")} onChange={(event) => setFormState((current) => ({ ...current, description: event.target.value }))} value={formState.description} />
              <Input label={tr("operationsPage.sourceModule")} onChange={(event) => setFormState((current) => ({ ...current, sourceModule: event.target.value }))} value={formState.sourceModule} />
              <Input label={tr("operationsPage.sourceRecord")} onChange={(event) => setFormState((current) => ({ ...current, sourceRecordId: event.target.value }))} value={formState.sourceRecordId} />
              <Input label={tr("operationsPage.assigned")} onChange={(event) => setFormState((current) => ({ ...current, assignedToName: event.target.value }))} value={formState.assignedToName} />
              <Button size="lg" type="submit">{tr("operationsPage.createAlert2")}</Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader eyebrow={tr("operationsPage.liveAlerts")} title={tr("operationsPage.currentEscalations")} />
            <CardContent className="space-y-4">
              {alerts.length ? alerts.map((alert) => (
                <div className="rounded-xl border border-[var(--color-border)] p-4" key={alert.alertNumber}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[var(--color-foreground)]">{alert.title}</p>
                      <p className="mt-1 text-sm text-[var(--color-foreground-muted)]">{alert.description || tr("operationsPage.noDetailProvided")}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge tone={toneForSeverity(alert.severity)}>{codeLabel(alert.severity)}</Badge>
                      <Badge tone={toneForStatus(alert.status)}>{codeLabel(alert.status)}</Badge>
                    </div>
                  </div>
                  {String(alert.alertNumber).startsWith("DERIVED-") ? null : (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button onClick={() => updateAlertStatus(alert.alertNumber, "acknowledged")} size="sm" type="button" variant="secondary">{tr("operationsPage.acknowledge")}</Button>
                      <Button onClick={() => updateAlertStatus(alert.alertNumber, "resolved")} size="sm" type="button" variant="success">{tr("operationsPage.resolve")}</Button>
                    </div>
                  )}
                </div>
              )) : <EmptyState description={tr("operationsPage.operationalStockLabSync")} title={tr("operationsPage.noAlertsRightNow")} />}
            </CardContent>
          </Card>

          <Card>
            <CardHeader eyebrow={tr("operationsPage.dataCleanup")} title={tr("operationsPage.topQualityIssues")} />
            <CardContent>
              <DataTable
                columns={[
                  { key: "module", get label() { return tr("operationsPage.module"); } },
                  { key: "record", get label() { return tr("operationsPage.record"); } },
                  { key: "problem", get label() { return tr("operationsPage.problem"); } },
                  { key: "suggestedAction", get label() { return tr("operationsPage.suggestedAction"); } },
                ]}
                rows={dataQuality.slice(0, 10).map((item, index) => ({ id: `${item.record}-${index}`, ...item }))}
              />
            </CardContent>
          </Card>
        </div>
      </section>
    </OperationsPageScaffold>
  );
}

export function DocumentVerificationPage() {
  const [formState, setFormState] = useState({
    documentType: "patient_health_card",
    documentNumber: "",
    issuingFacility: "",
    issueDate: "",
    patientMaskedIdentifier: "",
    resourceType: "",
    resourceId: "",
  });
  const [result, setResult] = useState(null);
  const [lookupToken, setLookupToken] = useState("");
  const [lookupResult, setLookupResult] = useState(null);

  async function createVerification(event) {
    event.preventDefault();
    const response = await api.post("/operations/document-verifications", formState);
    setResult(response.data.data);
  }

  async function verifyLookup(event) {
    event.preventDefault();
    const response = await api.get(`/operations/verify/${lookupToken}`);
    setLookupResult(response.data.data);
  }

  const publicUrl = result ? `${window.location.origin}/verify/${result.publicToken}` : "";

  return (
    <OperationsPageScaffold description={tr("operationsPage.generateQrReadyPublic")} eyebrow={tr("operationsPage.documentVerification")} title={tr("operationsPage.verificationQrWorkflow")}>
      <section className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader eyebrow={tr("operationsPage.createVerification")} title={tr("operationsPage.issueVerifiableDocument")} />
          <CardContent>
            <form className="space-y-4" onSubmit={createVerification}>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("operationsPage.documentType")}</span>
                <select className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm" onChange={(event) => setFormState((current) => ({ ...current, documentType: event.target.value }))} value={formState.documentType}>
                  <option value="patient_health_card">{tr("operationsPage.patientHealthCard")}</option>
                  <option value="lab_report">{tr("operationsPage.labReport")}</option>
                  <option value="vaccination_certificate">{tr("operationsPage.vaccinationCertificate")}</option>
                  <option value="prescription">{tr("operationsPage.prescription")}</option>
                  <option value="referral_letter">{tr("operationsPage.referralLetter")}</option>
                  <option value="medical_certificate">{tr("operationsPage.medicalCertificate")}</option>
                </select>
              </label>
              <Input label={tr("operationsPage.documentNumber")} onChange={(event) => setFormState((current) => ({ ...current, documentNumber: event.target.value }))} value={formState.documentNumber} />
              <Input label={tr("operationsPage.issuingFacility")} onChange={(event) => setFormState((current) => ({ ...current, issuingFacility: event.target.value }))} value={formState.issuingFacility} />
              <Input label={tr("operationsPage.issueDate")} onChange={(event) => setFormState((current) => ({ ...current, issueDate: event.target.value }))} type="date" value={formState.issueDate} />
              <Input label={tr("operationsPage.maskedPatientId")} onChange={(event) => setFormState((current) => ({ ...current, patientMaskedIdentifier: event.target.value }))} value={formState.patientMaskedIdentifier} />
              <Input label={tr("operationsPage.resourceType")} onChange={(event) => setFormState((current) => ({ ...current, resourceType: event.target.value }))} value={formState.resourceType} />
              <Input label={tr("operationsPage.resourceId")} onChange={(event) => setFormState((current) => ({ ...current, resourceId: event.target.value }))} value={formState.resourceId} />
              <Button size="lg" type="submit">{tr("operationsPage.createVerification2")}</Button>
            </form>
            {result ? (
              <div className="mt-6 rounded-xl border border-[var(--color-border)] p-4">
                <p className="text-sm font-semibold text-[var(--color-foreground)]">{tr("operationsPage.verificationCreated")}</p>
                <p className="mt-2 text-sm text-[var(--color-foreground-muted)]">{tr("operationsPage.token")}: {result.publicToken}</p>
                <a className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-brand)]" href={publicUrl} rel="noreferrer" target="_blank">
                  {tr("operationsPage.openPublicVerification")}
                  <FiArrowUpRight size={16} />
                </a>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader eyebrow={tr("operationsPage.publicVerification")} title={tr("operationsPage.checkIssuedDocument")} />
          <CardContent>
            <form className="space-y-4" onSubmit={verifyLookup}>
              <Input icon={FiSearch} label={tr("operationsPage.publicToken")} onChange={(event) => setLookupToken(event.target.value)} value={lookupToken} />
              <Button size="lg" type="submit" variant="secondary">{tr("operationsPage.verifyToken")}</Button>
            </form>
            {lookupResult ? (
              <div className="mt-6 space-y-3 rounded-xl border border-[var(--color-border)] p-4">
                <div className="flex items-center gap-2">
                  {lookupResult.valid ? <FiCheckCircle className="text-emerald-500" size={18} /> : <FiAlertTriangle className="text-rose-500" size={18} />}
                  <p className="text-sm font-semibold text-[var(--color-foreground)]">{lookupResult.valid ? tr("operationsPage.validDocument") : tr("operationsPage.documentNotValid")}</p>
                </div>
                <p className="text-sm text-[var(--color-foreground-muted)]">{tr("operationsPage.type")}: {lookupResult.documentType}</p>
                <p className="text-sm text-[var(--color-foreground-muted)]">{tr("operationsPage.number")}: {lookupResult.documentNumber || tr("operationsPage.notAvailable")}</p>
                <p className="text-sm text-[var(--color-foreground-muted)]">{tr("operationsPage.facility")}: {lookupResult.issuingFacility || tr("operationsPage.notAvailable")}</p>
                <p className="text-sm text-[var(--color-foreground-muted)]">{tr("operationsPage.issueDate")}: {lookupResult.issueDate ? formatDate(lookupResult.issueDate) : tr("operationsPage.notAvailable")}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </section>
    </OperationsPageScaffold>
  );
}

export function PublicVerificationPage() {
  const location = useLocation();
  const token = location.pathname.split("/").pop();
  const [result, setResult] = useState(null);

  useEffect(() => {
    async function load() {
      try {
        const response = await api.get(`/operations/verify/${token}`);
        setResult(response.data.data);
      } catch {
        setResult({ valid: false, status: "invalid", documentType: "unknown", documentNumber: "", issuingFacility: "" });
      }
    }

    if (token) {
      load();
    }
  }, [token]);

  return (
    <div className="app-shell-bg flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-2xl rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 shadow-[var(--shadow-soft)]">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-[image:var(--gradient-brand)] text-white">
            {result?.valid ? <FiCheckCircle size={24} /> : <FiAlertTriangle size={24} />}
          </div>
          <div>
            <p className="ui-eyebrow">{tr("operationsPage.publicVerification2")}</p>
            <h1 className="ui-heading mt-2">{result?.valid ? tr("operationsPage.documentVerified") : tr("operationsPage.verificationFailed")}</h1>
          </div>
        </div>
        {result ? (
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <Card className="p-0"><CardContent className="p-6"><p className="text-sm text-[var(--color-foreground-muted)]">{tr("operationsPage.status")}</p><p className="mt-2 text-lg font-semibold text-[var(--color-foreground)]">{result.status}</p></CardContent></Card>
            <Card className="p-0"><CardContent className="p-6"><p className="text-sm text-[var(--color-foreground-muted)]">{tr("operationsPage.documentType")}</p><p className="mt-2 text-lg font-semibold text-[var(--color-foreground)]">{result.documentType}</p></CardContent></Card>
            <Card className="p-0"><CardContent className="p-6"><p className="text-sm text-[var(--color-foreground-muted)]">{tr("operationsPage.documentNumber")}</p><p className="mt-2 text-lg font-semibold text-[var(--color-foreground)]">{result.documentNumber || tr("operationsPage.notAvailable")}</p></CardContent></Card>
            <Card className="p-0"><CardContent className="p-6"><p className="text-sm text-[var(--color-foreground-muted)]">{tr("operationsPage.issuingFacility")}</p><p className="mt-2 text-lg font-semibold text-[var(--color-foreground)]">{result.issuingFacility || tr("operationsPage.notAvailable")}</p></CardContent></Card>
          </div>
        ) : null}
      </div>
    </div>
  );
}
