import { useEffect, useState } from "react";
import { PatientQrCode } from "../../components/patients/PatientQrCode";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../../services/api";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { Breadcrumbs } from "../../components/ui/Breadcrumbs";
import { Tabs } from "../../components/ui/Tabs";
import { ErrorState } from "../../components/ui/EmptyState";
import { LoadingBlock } from "../../components/ui/Spinner";
import { PatientAppAccessCard } from "../../components/patients/PatientAppAccessCard";
import { EditPatientDialog } from "../../components/patients/EditPatientDialog";
import { Button } from "../../components/ui/Button";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { FamilyAccessCard } from "../../components/patients/FamilyAccessCard";
import { CarePlanCard } from "../../components/care-plan/CarePlanCard";
import {
  LabResultsSection,
  MedicalHistorySection,
  OverviewSection,
  PrescriptionsSection,
  ProfileHeader,
  VisitsSection,
} from "../../components/patient-profile/ProfileSections";
import { TimelineSection } from "../../components/patient-profile/TimelineSection";
import { ReportsPanel } from "../../components/reports/ReportsPanel";
import { HealthPanel } from "../../components/health/HealthPanel";
import { canAccess, screens } from "../../config/navigation";
import { useAuth } from "../../context/AuthContext";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { currentLocale, tr } from "../../i18n";
import { n } from "../../utils/names";
import { useTranslation } from "react-i18next";

const TABS = [
  { value: "overview", get label() { return tr("patientsStaff.overview"); } },
  { value: "timeline", get label() { return tr("timeline.title"); } },
  { value: "history", get label() { return tr("patientsStaff.medicalHistory"); } },
  { value: "visits", get label() { return tr("patientsStaff.visits"); } },
  { value: "prescriptions", get label() { return tr("patientsStaff.prescriptions"); } },
  { value: "reports", get label() { return tr("patientsStaff.reports"); } },
  { value: "health", get label() { return tr("patientsStaff.healthReadings"); } },
  { value: "reminders", get label() { return tr("patientsStaff.carePlanReminders"); } },
];

/** Same list as the server's REPORT_UPLOADERS. */
const REPORT_UPLOADERS = ["admin", "doctor", "lab_technician", "receptionist", "nurse", "health_worker"];
// Who may set a patient's home tracking plan (same as the care plan).
const CARE_PLAN_EDITORS = ["admin", "doctor"];

/**
 * Staff view of one patient: a header with the key facts, then tabs.
 * The open tab is kept in the URL (?tab=reports) so it can be linked.
 */
export function PatientDetailsPage() {
  useTranslation(); // draws again when Tamil names arrive
  const location = useLocation();
  const { patientId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = TABS.some((tab) => tab.value === searchParams.get("tab")) ? searchParams.get("tab") : "overview";
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState(false);
  const [archiving, setArchiving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadPatientProfile() {
      setLoading(true);
      try {
        const response = await api.get(`/patients/${patientId}/clinical-profile`);
        if (!cancelled) setProfile(response.data.data);
      } catch {
        if (!cancelled) setProfile(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadPatientProfile();
    return () => {
      cancelled = true;
    };
  }, [patientId, reloadKey]);

  const patient = profile?.patient;

  async function archivePatient() {
    const confirmed = await confirm({
      title: tr("patientsStaff.archiveTitle"),
      message: tr("patientsStaff.archiveMessage", { name: n(patient.fullName) }),
      confirmLabel: tr("patientsStaff.archivePatient"),
    });
    if (!confirmed) return;
    setArchiving(true);
    try {
      await api.post(`/patients/${patient.patientId}/archive`);
      toast.success(tr("patientsStaff.patientArchived"));
      navigate("/patients", { replace: true });
    } catch (error) {
      toast.error(getErrorMessage(error));
      setArchiving(false);
    }
  }

  if (loading) return <LoadingBlock label={tr("patientsStaff.loadingPatient")} />;
  if (!patient) {
    return <ErrorState description={tr("patientsStaff.weCouldNotLoad")} onRetry={() => setReloadKey((key) => key + 1)} title={tr("patientsStaff.patientNotAvailable")} />;
  }

  const setTab = (value) => setSearchParams(value === "overview" ? {} : { tab: value }, { replace: true });
  const counts = { visits: profile.visits?.length, prescriptions: profile.prescriptions?.length };

  return (
    <div className="space-y-6">
      <Breadcrumbs items={getBreadcrumbs(location.pathname)} />
      <ProfileHeader
        actions={
          <>
            {canAccess(screens.checkIn, user?.role) ? (
              <Link to={`/check-in?patient=${encodeURIComponent(patient.patientId)}`}>
                <Button asChild size="sm">
                  {tr("checkIn.giveToken")}
                </Button>
              </Link>
            ) : null}
            <Button onClick={() => setEditing(true)} size="sm" variant="secondary">
              {tr("patientsStaff.editDetails")}
            </Button>
            {user?.role === "admin" ? (
              <Button loading={archiving} onClick={archivePatient} size="sm" variant="danger">
                {tr("patientsStaff.archivePatient")}
              </Button>
            ) : null}
          </>
        }
        patient={patient}
      />
      <EditPatientDialog
        onClose={() => setEditing(false)}
        onSaved={(saved) => setProfile((current) => ({ ...current, patient: saved }))}
        open={editing}
        patient={patient}
      />

      <Tabs ariaLabel={tr("patientsStaff.patientRecordSections")} items={TABS.map((tab) => ({ ...tab, count: counts[tab.value] || undefined }))} onChange={setTab} value={activeTab} />

      {activeTab === "overview" ? (
        <OverviewSection
          aside={
            <Card>
              <CardHeader title={tr("patientsStaff.identityContact")} />
              <CardContent className="space-y-3 text-sm">
                <p>
                  <span className="text-fg-muted">{tr("patientsStaff.emergencyContact")} </span>
                  <span className="font-medium text-fg">
                    {patient.emergencyContact
                      ? [patient.emergencyContactName, patient.emergencyContactRelation && `(${patient.emergencyContactRelation})`, patient.emergencyContact].filter(Boolean).join(" ")
                      : tr("myContact.none")}
                  </span>
                </p>
                {patient.guardianName ? (
                  <p>
                    <span className="text-fg-muted">{tr("patientsStaff.guardian")} </span>
                    <span className="font-medium text-fg">{n(patient.guardianName)}</span>
                  </p>
                ) : null}
                <p>
                  <span className="text-fg-muted">{tr("patientsStaff.recordUpdated")} </span>
                  <span className="font-medium text-fg">{new Date(patient.updatedAt).toLocaleDateString(currentLocale())}</span>
                </p>
                <PatientQrCode className="h-28 w-28" label={tr("patientsStaff.qrFor", { name: n(patient.fullName) })} value={patient.qrCodeValue} />
              </CardContent>
            </Card>
          }
          record={profile}
          timeline={profile.timeline}
        />
      ) : null}

      {activeTab === "timeline" ? <TimelineSection url={`/patients/${patient.patientId}/timeline`} /> : null}
      {activeTab === "history" ? <MedicalHistorySection patient={patient} vaccinations={profile.vaccinations} /> : null}
      {activeTab === "visits" ? <VisitsSection visits={profile.visits} /> : null}
      {activeTab === "prescriptions" ? <PrescriptionsSection pdfUrl={(number) => `/patients/${patient.patientId}/prescriptions/${encodeURIComponent(number)}/pdf`} prescriptions={profile.prescriptions} /> : null}

      {activeTab === "reports" ? (
        <div className="space-y-6">
          <ReportsPanel basePath={`/patients/${patient.patientId}`} canUpload={REPORT_UPLOADERS.includes(user?.role)} />
          <LabResultsSection labResults={profile.labResults} />
        </div>
      ) : null}

      {activeTab === "health" ? (
        <HealthPanel basePath={`/patients/${patient.patientId}`} canEditPlan={CARE_PLAN_EDITORS.includes(user?.role)} patientId={patient.patientId} staff />
      ) : null}

      {activeTab === "reminders" ? (
        <div className="space-y-6">
          <CarePlanCard patientId={patient.patientId} patientName={n(patient.fullName)} />
          <PatientAppAccessCard patientId={patient.patientId} patientName={n(patient.fullName)} />
          <FamilyAccessCard patientId={patient.patientId} patientName={n(patient.fullName)} />
        </div>
      ) : null}
    </div>
  );
}
