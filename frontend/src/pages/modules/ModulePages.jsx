import { useEffect, useState } from "react";
import { FiAlertTriangle } from "react-icons/fi";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../../services/api";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { DataTable } from "../../components/ui/DataTable";
import { EmptyState } from "../../components/ui/EmptyState";
import { FilterBar } from "../../components/ui/FilterBar";
import { Input } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { SearchBar } from "../../components/ui/SearchBar";
import { StatCard } from "../../components/ui/StatCard";
import { Badge } from "../../components/ui/Badge";
import {
  appointmentSummary,
  labCards,
  medicineInventory,
  queueColumns,
  reportCategories,
  settingsSections,
  faqItems,
} from "../../data/mockAppData";
import { useConnectivity } from "../../context/ConnectivityContext";
import { offlineDb } from "../../services/offline-db";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { tr, codeLabel } from "../../i18n";

function PageScaffold({ eyebrow, title, description, actionLabel, filters, searchPlaceholder, children }) {
  const location = useLocation();

  return (
    <div className="space-y-6">
      <PageHeader
        actions={actionLabel ? <Button size="lg" type="button">{actionLabel}</Button> : null}
        breadcrumbs={getBreadcrumbs(location.pathname)}
        description={description}
        eyebrow={eyebrow}
        title={title}
      />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchBar className="w-full lg:max-w-md" placeholder={searchPlaceholder} />
        <FilterBar filters={filters} />
      </div>
      {children}
    </div>
  );
}

export function RegisterPatientPage() {
  const navigate = useNavigate();
  const { isOnline, queueMutation } = useConnectivity();
  const [formState, setFormState] = useState({
    firstName: "",
    lastName: "",
    dateOfBirth: "",
    gender: "female",
    phone: "",
    bloodGroup: "",
    village: "",
    district: "",
    state: "Tamil Nadu",
    pinCode: "",
    guardianName: "",
    emergencyContact: "",
    occupation: "",
    insurance: "",
    disability: "",
    medicalHistory: "",
    chronicDiseases: "",
    allergies: "",
    currentMedications: "",
    heightCm: "",
    weightKg: "",
  });
  const [errorMessage, setErrorMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [duplicateMatches, setDuplicateMatches] = useState([]);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);

  useEffect(() => {
    offlineDb.get("draftForms", "patient-registration").then((draft) => {
      if (draft) {
        setFormState((current) => ({ ...current, ...draft }));
      }
    });
  }, []);

  useEffect(() => {
    offlineDb.set("draftForms", "patient-registration", formState);
  }, [formState]);

  async function runDuplicateCheck() {
    const hasEnoughInput = formState.firstName && (formState.phone || formState.dateOfBirth || formState.village);

    if (!isOnline || !hasEnoughInput) {
      setDuplicateMatches([]);
      return [];
    }

    setCheckingDuplicates(true);

    try {
      const response = await api.post("/patients/duplicate-check", {
        firstName: formState.firstName,
        lastName: formState.lastName,
        dateOfBirth: formState.dateOfBirth,
        phone: formState.phone,
        village: formState.village,
        guardianName: formState.guardianName,
        gender: formState.gender,
      });
      setDuplicateMatches(response.data.data);
      return response.data.data;
    } catch {
      setDuplicateMatches([]);
      return [];
    } finally {
      setCheckingDuplicates(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setErrorMessage("");

    const payload = {
      firstName: formState.firstName,
      lastName: formState.lastName,
      dateOfBirth: formState.dateOfBirth,
      gender: formState.gender,
      phone: formState.phone,
      bloodGroup: formState.bloodGroup,
      guardianName: formState.guardianName,
      emergencyContact: formState.emergencyContact,
      occupation: formState.occupation,
      insurance: formState.insurance,
      disability: formState.disability,
      address: {
        village: formState.village,
        district: formState.district,
        state: formState.state,
        pinCode: formState.pinCode,
      },
      medicalFlags: {
        medicalHistory: formState.medicalHistory ? formState.medicalHistory.split(",").map((item) => item.trim()).filter(Boolean) : [],
        chronicDiseases: formState.chronicDiseases ? formState.chronicDiseases.split(",").map((item) => item.trim()).filter(Boolean) : [],
        allergies: formState.allergies ? formState.allergies.split(",").map((item) => item.trim()).filter(Boolean) : [],
        currentMedications: formState.currentMedications ? formState.currentMedications.split(",").map((item) => item.trim()).filter(Boolean) : [],
      },
      vitals: {
        heightCm: formState.heightCm ? Number(formState.heightCm) : undefined,
        weightKg: formState.weightKg ? Number(formState.weightKg) : undefined,
      },
    };

    try {
      if (!isOnline) {
        await queueMutation({ method: "post", url: "/patients", body: payload });
        setErrorMessage("Saved offline. This registration will synchronize when connection returns.");
        return;
      }

      const matches = await runDuplicateCheck();
      if (matches.some((item) => item.matchPercentage >= 70)) {
        setErrorMessage("Possible duplicate patient found. Review the suggested matches below before creating a new record.");
        return;
      }

      const response = await api.post("/patients", payload);

      await offlineDb.set("draftForms", "patient-registration", null);
      navigate(`/patients/${response.data.data.patientId}`);
    } catch (error) {
      setErrorMessage(error.response?.data?.message || tr("modulesPage.unableRegisterPatient"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={getBreadcrumbs("/patients/register")}
        description={tr("modulesPage.registrationFormNowConnected")}
        eyebrow={tr("modulesPage.registration")}
        title={tr("modulesPage.registerPatient")}
      />

      <form className="space-y-6" onSubmit={handleSubmit}>
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Input label={tr("modulesPage.firstName")} onChange={(event) => setFormState((current) => ({ ...current, firstName: event.target.value }))} value={formState.firstName} />
          <Input label={tr("modulesPage.lastName")} onBlur={runDuplicateCheck} onChange={(event) => setFormState((current) => ({ ...current, lastName: event.target.value }))} value={formState.lastName} />
          <Input label={tr("modulesPage.dateBirth")} onBlur={runDuplicateCheck} onChange={(event) => setFormState((current) => ({ ...current, dateOfBirth: event.target.value }))} type="date" value={formState.dateOfBirth} />
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("modulesPage.gender")}</span>
            <select className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm" onChange={(event) => setFormState((current) => ({ ...current, gender: event.target.value }))} value={formState.gender}>
              <option value="female">{tr("modulesPage.female")}</option>
              <option value="male">{tr("modulesPage.male")}</option>
              <option value="other">{tr("modulesPage.other")}</option>
            </select>
          </label>
          <Input label={tr("modulesPage.phone")} onBlur={runDuplicateCheck} onChange={(event) => setFormState((current) => ({ ...current, phone: event.target.value }))} value={formState.phone} />
          <Input label={tr("modulesPage.bloodGroup")} onChange={(event) => setFormState((current) => ({ ...current, bloodGroup: event.target.value }))} value={formState.bloodGroup} />
          <Input label={tr("modulesPage.village")} onBlur={runDuplicateCheck} onChange={(event) => setFormState((current) => ({ ...current, village: event.target.value }))} value={formState.village} />
          <Input label={tr("modulesPage.district")} onChange={(event) => setFormState((current) => ({ ...current, district: event.target.value }))} value={formState.district} />
          <Input label={tr("modulesPage.pinCode")} onChange={(event) => setFormState((current) => ({ ...current, pinCode: event.target.value }))} value={formState.pinCode} />
          <Input label={tr("modulesPage.guardian")} onChange={(event) => setFormState((current) => ({ ...current, guardianName: event.target.value }))} value={formState.guardianName} />
          <Input label={tr("modulesPage.emergencyContact")} onChange={(event) => setFormState((current) => ({ ...current, emergencyContact: event.target.value }))} value={formState.emergencyContact} />
          <Input label={tr("modulesPage.occupation")} onChange={(event) => setFormState((current) => ({ ...current, occupation: event.target.value }))} value={formState.occupation} />
          <Input label={tr("modulesPage.insurance")} onChange={(event) => setFormState((current) => ({ ...current, insurance: event.target.value }))} value={formState.insurance} />
          <Input label={tr("modulesPage.disability")} onChange={(event) => setFormState((current) => ({ ...current, disability: event.target.value }))} value={formState.disability} />
          <Input label={tr("modulesPage.heightCm")} onChange={(event) => setFormState((current) => ({ ...current, heightCm: event.target.value }))} type="number" value={formState.heightCm} />
          <Input label={tr("modulesPage.weightKg")} onChange={(event) => setFormState((current) => ({ ...current, weightKg: event.target.value }))} type="number" value={formState.weightKg} />
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <Input hint={tr("modulesPage.commaSeparated")} label={tr("modulesPage.medicalHistory")} onChange={(event) => setFormState((current) => ({ ...current, medicalHistory: event.target.value }))} value={formState.medicalHistory} />
          <Input hint={tr("modulesPage.commaSeparated")} label={tr("modulesPage.chronicDiseases")} onChange={(event) => setFormState((current) => ({ ...current, chronicDiseases: event.target.value }))} value={formState.chronicDiseases} />
          <Input hint={tr("modulesPage.commaSeparated")} label={tr("modulesPage.allergies")} onChange={(event) => setFormState((current) => ({ ...current, allergies: event.target.value }))} value={formState.allergies} />
          <Input hint={tr("modulesPage.commaSeparated")} label={tr("modulesPage.currentMedications")} onChange={(event) => setFormState((current) => ({ ...current, currentMedications: event.target.value }))} value={formState.currentMedications} />
        </section>

        {checkingDuplicates ? <p className="text-sm text-[var(--color-foreground-muted)]">{tr("modulesPage.checkingSimilarPatientRecords")}</p> : null}
        {duplicateMatches.length ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
            <div className="flex items-start gap-3">
              <FiAlertTriangle className="mt-1 text-amber-400" size={18} />
              <div className="space-y-3">
                <p className="text-sm font-semibold text-[var(--color-foreground)]">{tr("modulesPage.possibleDuplicateRecordsFound")}</p>
                {duplicateMatches.map((match) => (
                  <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3" key={match.patientId}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[var(--color-foreground)]">{match.fullName}</p>
                        <p className="text-xs text-[var(--color-foreground-muted)]">{tr("modulesPage.match")} {match.matchPercentage}% | {match.matchingFields.join(", ") || tr("modulesPage.manualReview")}</p>
                      </div>
                      <Link to={`/patients/${match.patientId}`}>
                        <Button size="sm" type="button" variant="secondary">{tr("modulesPage.openPatient")}</Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
        {errorMessage ? <p className="text-sm text-[var(--color-danger)]">{errorMessage}</p> : null}

        <div className="flex gap-3">
          <Button size="lg" type="submit">{saving ? tr("modulesPage.saving") : tr("modulesPage.createPatientRecord")}</Button>
          <Link to="/patients">
            <Button size="lg" type="button" variant="secondary">{tr("modulesPage.backPatientList")}</Button>
          </Link>
        </div>
      </form>
    </div>
  );
}

export function VisitHistoryPage() {
  return (
    <PageScaffold
      description={tr("modulesPage.clinicalHistoryTimelineFilters")}
      eyebrow={tr("modulesPage.visitHistory")}
      filters={["This Week", "Doctor", "Chronic Cases"]}
      searchPlaceholder="Search by visit ID, diagnosis, or patient..."
      title={tr("modulesPage.visitHistory2")}
    >
      <EmptyState
        description={tr("modulesPage.patientLevelVisitTimelines")}
        title={tr("modulesPage.visitTimelineWorkspaceReady")}
      />
    </PageScaffold>
  );
}

export function AppointmentsPage() {
  return (
    <PageScaffold
      actionLabel={tr("modulesPage.bookAppointment")}
      description={tr("modulesPage.unifiedAppointmentListCalendar")}
      eyebrow={tr("modulesPage.appointments")}
      filters={["Upcoming", "Completed", "Cancelled"]}
      searchPlaceholder="Search by patient, doctor, or slot..."
      title={tr("modulesPage.appointments")}
    >
      <section className="grid gap-4 md:grid-cols-3">
        {appointmentSummary.map((item) => (
          <StatCard accent={item.accent} detail={item.detail} key={item.label} label={item.label} value={item.value} />
        ))}
      </section>
      <EmptyState description={tr("modulesPage.listBookingWorkflowsRemain")} title={tr("modulesPage.appointmentWorkbenchPrepared")} />
    </PageScaffold>
  );
}

export function CalendarPage() {
  return (
    <PageScaffold actionLabel={tr("modulesPage.newSlot")} description={tr("modulesPage.calendarFirstOperationalView")} eyebrow={tr("modulesPage.calendar")} filters={["Day", "Week", "Month"]} searchPlaceholder="Search for calendar events..." title={tr("modulesPage.appointmentCalendar")}>
      <Card>
        <CardHeader eyebrow={tr("modulesPage.calendarCanvas")} title={tr("modulesPage.schedulingGridPlaceholder")} />
        <CardContent>
          <EmptyState description={tr("modulesPage.visualPlaceholderStandsPremium")} title={tr("modulesPage.calendarLayoutStaged")} />
        </CardContent>
      </Card>
    </PageScaffold>
  );
}

export function QueuePage() {
  return (
    <PageScaffold actionLabel={tr("modulesPage.generateToken")} description={tr("modulesPage.tokenQueueOperationsSeparate")} eyebrow={tr("modulesPage.queue")} filters={["Current", "Emergency", "Completed"]} searchPlaceholder="Search token, patient, or service desk..." title={tr("modulesPage.tokenQueue")}>
      <DataTable
        columns={[
          { key: "token", get label() { return tr("modulesPage.token"); } },
          { key: "patient", get label() { return tr("modulesPage.patient"); } },
          { key: "desk", get label() { return tr("modulesPage.desk"); } },
          { key: "status", get label() { return tr("modulesPage.status"); }, render: (value) => <Badge tone={value === "Emergency" ? "danger" : value === "Current" ? "info" : "neutral"}>{codeLabel(value)}</Badge> },
          { key: "priority", get label() { return tr("modulesPage.priority"); } },
        ]}
        rows={queueColumns}
      />
    </PageScaffold>
  );
}

export function WaitingQueuePage() {
  return (
    <PageScaffold description={tr("modulesPage.dedicatedWaitingRoomSurface")} eyebrow={tr("modulesPage.waitingQueue")} filters={["Normal", "Priority", "Emergency"]} searchPlaceholder="Search waiting patients..." title={tr("modulesPage.waitingQueue2")}>
      <EmptyState description={tr("modulesPage.waitingRoomStateTransitions")} title={tr("modulesPage.waitingRoomSurfacePrepared")} />
    </PageScaffold>
  );
}

export function DoctorsPage() {
  return (
    <PageScaffold description={tr("modulesPage.doctorWorkspaceLandingPage")} eyebrow={tr("modulesPage.doctors")} filters={["Available", "Consulting", "Follow-ups"]} searchPlaceholder="Search doctors or assigned queues..." title={tr("modulesPage.doctorDashboard")}>
      <EmptyState description={tr("modulesPage.pageReadyReceiveDoctor")} title={tr("modulesPage.doctorWorkspacePrepared")} />
    </PageScaffold>
  );
}

export function PharmacyPage() {
  return (
    <PageScaffold description={tr("modulesPage.inventoryLowStockAlerts")} eyebrow={tr("modulesPage.pharmacy")} filters={["Low Stock", "Expiring", "Suppliers"]} searchPlaceholder="Search medicine, batch, or supplier..." title={tr("modulesPage.pharmacyInventory")}>
      <section className="grid gap-4 md:grid-cols-3">
        {medicineInventory.map((item) => (
          <Card key={item.name} hover>
            <CardHeader eyebrow={item.state} title={item.name} />
            <CardContent>
              <p className="text-sm text-[var(--color-foreground-muted)]">{tr("modulesPage.stock")}: {item.stock}</p>
              <p className="mt-2 text-sm text-[var(--color-foreground-muted)]">{tr("modulesPage.expiry")}: {item.expiry}</p>
            </CardContent>
          </Card>
        ))}
      </section>
    </PageScaffold>
  );
}

export function LaboratoryPage() {
  return (
    <PageScaffold actionLabel={tr("modulesPage.uploadReport")} description={tr("modulesPage.dragDropUploadSurface")} eyebrow={tr("modulesPage.laboratory")} filters={["Pending", "Completed", "Urgent"]} searchPlaceholder="Search report, patient, or test type..." title={tr("modulesPage.laboratory")}>
      <section className="grid gap-4 md:grid-cols-3">
        {labCards.map((item) => (
          <StatCard accent="linear-gradient(135deg,#0c879d,#84dbe4)" detail={item.detail} key={item.label} label={item.label} value={item.value} />
        ))}
      </section>
      <EmptyState description={tr("modulesPage.uploadWorkflowUiReport")} title={tr("modulesPage.labOperationsPagePrepared")} />
    </PageScaffold>
  );
}

export function VaccinationPage() {
  return (
    <PageScaffold description={tr("modulesPage.scheduleDueDatesMaternal")} eyebrow={tr("modulesPage.vaccination")} filters={["Children", "Adults", "Pregnancy"]} searchPlaceholder="Search patient, vaccine, or due date..." title={tr("modulesPage.vaccination")}>
      <EmptyState description={tr("modulesPage.vaccinationHistoryRemindersGovernment")} title={tr("modulesPage.vaccinationProgramViewPrepared")} />
    </PageScaffold>
  );
}

export function ReportsPage() {
  return (
    <PageScaffold actionLabel={tr("modulesPage.generateReport")} description={tr("modulesPage.exportOrientedPagePatient")} eyebrow={tr("modulesPage.reports")} filters={["PDF", "Excel", "Printable"]} searchPlaceholder="Search report template or category..." title={tr("modulesPage.reports")}>
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {reportCategories.map((item) => (
          <Card key={item} hover>
            <CardHeader eyebrow={tr("modulesPage.exportReady")} title={item} />
            <CardContent>
              <p className="text-sm text-[var(--color-foreground-muted)]">{tr("modulesPage.professionalExportEntryPoint")} {item.toLowerCase()}.</p>
            </CardContent>
          </Card>
        ))}
      </section>
    </PageScaffold>
  );
}

export function AnalyticsPage() {
  return (
    <PageScaffold description={tr("modulesPage.mockAnalyticsShellGrowth")} eyebrow={tr("modulesPage.analytics")} filters={["Patients", "Diseases", "Villages"]} searchPlaceholder="Search dashboard metric or cohort..." title={tr("modulesPage.analytics")}>
      <section className="grid gap-4 xl:grid-cols-3">
        <Card><CardHeader eyebrow={tr("modulesPage.growth")} title={tr("modulesPage.patientTrendVisualization")} /><CardContent><EmptyState description={tr("modulesPage.chartComponentSlotRealistic")} title={tr("modulesPage.trendChartStaged")} /></CardContent></Card>
        <Card><CardHeader eyebrow={tr("modulesPage.demographics")} title={tr("modulesPage.genderAgeSplit")} /><CardContent><EmptyState description={tr("modulesPage.pieDistributionChartAreas")} title={tr("modulesPage.demographicChartsStaged")} /></CardContent></Card>
        <Card><CardHeader eyebrow={tr("modulesPage.villageHealth")} title={tr("modulesPage.coverageDiseaseHeatMap")} /><CardContent><EmptyState description={tr("modulesPage.heatMapCommunityMetrics")} title={tr("modulesPage.villageAnalyticsStaged")} /></CardContent></Card>
      </section>
    </PageScaffold>
  );
}

export function NotificationsPage() {
  return (
    <PageScaffold description={tr("modulesPage.centralInboxSmsEmail")} eyebrow={tr("modulesPage.notifications")} filters={["Unread", "Reminders", "System"]} searchPlaceholder="Search alerts or recipients..." title={tr("modulesPage.notificationCenter")}>
      <EmptyState description={tr("modulesPage.notificationOrchestrationWillConnected")} title={tr("modulesPage.notificationWorkspacePrepared")} />
    </PageScaffold>
  );
}

export function SettingsPage() {
  return (
    <PageScaffold description={tr("modulesPage.modernSettingsLayoutAccount")} eyebrow={tr("modulesPage.settings")} filters={["Profile", "Theme", "Security"]} searchPlaceholder="Search setting or policy..." title={tr("modulesPage.settings")}>
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {settingsSections.map((item) => (
          <Card key={item} hover>
            <CardHeader eyebrow={tr("modulesPage.settingsSection")} title={item} />
            <CardContent>
              <p className="text-sm text-[var(--color-foreground-muted)]">{item} controls and configuration surface.</p>
            </CardContent>
          </Card>
        ))}
      </section>
    </PageScaffold>
  );
}

export function HelpPage() {
  return (
    <PageScaffold description={tr("modulesPage.supportOnboardingAreaFaq")} eyebrow={tr("modulesPage.helpCenter")} filters={["FAQ", "Contact", "Support"]} searchPlaceholder="Search help topics..." title={tr("modulesPage.helpCenter2")}>
      <section className="grid gap-4 xl:grid-cols-3">
        {faqItems.map((item) => (
          <Card key={item.q}>
            <CardHeader eyebrow={tr("modulesPage.faq")} title={item.q} />
            <CardContent>
              <p className="text-sm text-[var(--color-foreground-muted)]">{item.a}</p>
            </CardContent>
          </Card>
        ))}
      </section>
      <div className="flex gap-3">
        <Link to="/settings">
          <Button size="lg" type="button" variant="secondary">{tr("modulesPage.openSettings")}</Button>
        </Link>
        <Link to="/notifications">
          <Button size="lg" type="button">{tr("modulesPage.openAlerts")}</Button>
        </Link>
      </div>
    </PageScaffold>
  );
}
