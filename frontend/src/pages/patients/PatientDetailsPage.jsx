import { useEffect, useState } from "react";
import { useLocation, useParams, useSearchParams } from "react-router-dom";
import { api } from "../../services/api";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { Breadcrumbs } from "../../components/ui/Breadcrumbs";
import { Tabs } from "../../components/ui/Tabs";
import { ErrorState } from "../../components/ui/EmptyState";
import { LoadingBlock } from "../../components/ui/Spinner";
import { PatientAppAccessCard } from "../../components/patients/PatientAppAccessCard";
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
import { ReportsPanel } from "../../components/reports/ReportsPanel";
import { HealthPanel } from "../../components/health/HealthPanel";
import { useAuth } from "../../context/AuthContext";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { currentLocale, tr } from "../../i18n";

const TABS = [
  { value: "overview", get label() { return tr("patientsStaff.overview"); } },
  { value: "history", get label() { return tr("patientsStaff.medicalHistory"); } },
  { value: "visits", get label() { return tr("patientsStaff.visits"); } },
  { value: "prescriptions", get label() { return tr("patientsStaff.prescriptions"); } },
  { value: "reports", get label() { return tr("patientsStaff.reports"); } },
  { value: "health", get label() { return tr("patientsStaff.healthReadings"); } },
  { value: "reminders", get label() { return tr("patientsStaff.carePlanReminders"); } },
];

/** Same list as the server's REPORT_UPLOADERS. */
const REPORT_UPLOADERS = ["admin", "doctor", "lab_technician", "receptionist", "health_worker"];
// Who may set a patient's home tracking plan (same as the care plan).
const CARE_PLAN_EDITORS = ["admin", "doctor"];

/**
 * Staff view of one patient: a header with the key facts, then tabs.
 * The open tab is kept in the URL (?tab=reports) so it can be linked.
 */
export function PatientDetailsPage() {
  const location = useLocation();
  const { patientId } = useParams();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = TABS.some((tab) => tab.value === searchParams.get("tab")) ? searchParams.get("tab") : "overview";
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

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

  if (loading) return <LoadingBlock label={tr("patientsStaff.loadingPatient")} />;
  if (!patient) {
    return <ErrorState description={tr("patientsStaff.weCouldNotLoad")} onRetry={() => setReloadKey((key) => key + 1)} title={tr("patientsStaff.patientNotAvailable")} />;
  }

  const setTab = (value) => setSearchParams(value === "overview" ? {} : { tab: value }, { replace: true });
  const counts = { visits: profile.visits?.length, prescriptions: profile.prescriptions?.length };

  return (
    <div className="space-y-6">
      <Breadcrumbs items={getBreadcrumbs(location.pathname)} />
      <ProfileHeader patient={patient} />

      <Tabs ariaLabel={tr("patientsStaff.patientRecordSections")} items={TABS.map((tab) => ({ ...tab, count: counts[tab.value] || undefined }))} onChange={setTab} value={activeTab} />

      {activeTab === "overview" ? (
        <OverviewSection
          aside={
            <Card>
              <CardHeader title={tr("patientsStaff.identityContact")} />
              <CardContent className="space-y-3 text-sm">
                <p>
                  <span className="text-fg-muted">{tr("patientsStaff.emergencyContact")} </span>
                  <span className="font-medium text-fg">+91 {patient.emergencyContact || patient.phone}</span>
                </p>
                {patient.guardianName ? (
                  <p>
                    <span className="text-fg-muted">{tr("patientsStaff.guardian")} </span>
                    <span className="font-medium text-fg">{patient.guardianName}</span>
                  </p>
                ) : null}
                <p>
                  <span className="text-fg-muted">{tr("patientsStaff.recordUpdated")} </span>
                  <span className="font-medium text-fg">{new Date(patient.updatedAt).toLocaleDateString(currentLocale())}</span>
                </p>
                {patient.qrCodeValue ? (
                  <img
                    alt={tr("patientsStaff.qrFor", { name: patient.fullName })}
                    className="h-28 w-28 rounded-xl border border-line bg-white p-2"
                    src={`https://chart.googleapis.com/chart?cht=qr&chs=160x160&chl=${encodeURIComponent(patient.qrCodeValue)}`}
                  />
                ) : null}
              </CardContent>
            </Card>
          }
          record={profile}
          timeline={profile.timeline}
        />
      ) : null}

      {activeTab === "history" ? <MedicalHistorySection patient={patient} vaccinations={profile.vaccinations} /> : null}
      {activeTab === "visits" ? <VisitsSection visits={profile.visits} /> : null}
      {activeTab === "prescriptions" ? <PrescriptionsSection prescriptions={profile.prescriptions} /> : null}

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
          <CarePlanCard patientId={patient.patientId} patientName={patient.fullName} />
          <PatientAppAccessCard patientId={patient.patientId} patientName={patient.fullName} />
          <FamilyAccessCard patientId={patient.patientId} patientName={patient.fullName} />
        </div>
      ) : null}
    </div>
  );
}
