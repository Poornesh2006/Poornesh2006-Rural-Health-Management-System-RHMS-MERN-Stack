import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { ErrorState } from "../../components/ui/EmptyState";
import { LoadingBlock } from "../../components/ui/Spinner";
import { Tabs } from "../../components/ui/Tabs";
import { getErrorMessage } from "../../components/ui/Toast";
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
import { api } from "../../services/api";

/**
 * "My health record" for the signed-in patient — read only. Everything
 * comes from /me/*, so it can only ever show the patient's own data.
 */
export function PatientRecordPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [record, setRecord] = useState(null);
  const [state, setState] = useState({ loading: true, error: "" });

  const tabs = [
    { value: "overview", label: t("myRecord.overview") },
    { value: "timeline", label: t("timeline.title") },
    { value: "history", label: t("myRecord.history") },
    { value: "visits", label: t("myRecord.visits") },
    { value: "prescriptions", label: t("myRecord.prescriptions") },
    { value: "reports", label: t("myRecord.reports") },
  ];
  const activeTab = tabs.some((tab) => tab.value === searchParams.get("tab")) ? searchParams.get("tab") : "overview";

  const load = useCallback(async () => {
    setState({ loading: true, error: "" });
    try {
      const response = await api.get("/me/health-record");
      setRecord(response.data.data);
      setState({ loading: false, error: "" });
    } catch (error) {
      setState({ loading: false, error: getErrorMessage(error) });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (state.loading) return <LoadingBlock />;
  if (state.error) return <ErrorState description={state.error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <ProfileHeader patient={record.patient} />
      <Tabs
        ariaLabel={t("myRecord.title")}
        items={tabs}
        onChange={(value) => setSearchParams(value === "overview" ? {} : { tab: value }, { replace: true })}
        value={activeTab}
      />
      {activeTab === "overview" ? <OverviewSection record={record} /> : null}
      {activeTab === "timeline" ? <TimelineSection url="/me/timeline" /> : null}
      {activeTab === "history" ? <MedicalHistorySection patient={record.patient} vaccinations={record.vaccinations} /> : null}
      {activeTab === "visits" ? <VisitsSection visits={record.visits} /> : null}
      {activeTab === "prescriptions" ? <PrescriptionsSection pdfUrl={(number) => `/me/prescriptions/${encodeURIComponent(number)}/pdf`} prescriptions={record.prescriptions} /> : null}
      {activeTab === "reports" ? (
        <div className="space-y-6">
          <ReportsPanel basePath="/me" title={t("myRecord.myReports")} />
          <LabResultsSection labResults={record.labResults} />
        </div>
      ) : null}
    </div>
  );
}
