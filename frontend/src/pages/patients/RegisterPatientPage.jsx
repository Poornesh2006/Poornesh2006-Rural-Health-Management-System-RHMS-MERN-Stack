import { useEffect, useState } from "react";
import { FiAlertTriangle } from "react-icons/fi";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../services/api";
import { Button } from "../../components/ui/Button";
import { EMPTY_PATIENT_FORM, formToPayload, PatientFormFields } from "../../components/patients/PatientFormFields";
import { PageHeader } from "../../components/ui/PageHeader";
import { useConnectivity } from "../../context/ConnectivityContext";
import { offlineDb } from "../../services/offline-db";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { tr } from "../../i18n";
import { n } from "../../utils/names";
import { useTranslation } from "react-i18next";

export function RegisterPatientPage() {
  useTranslation(); // draws again when Tamil names arrive
  const navigate = useNavigate();
  const { isOnline, queueMutation } = useConnectivity();
  const [formState, setFormState] = useState(EMPTY_PATIENT_FORM);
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

    const payload = formToPayload(formState);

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
        <PatientFormFields form={formState} onChange={(field, value) => setFormState((current) => ({ ...current, [field]: value }))} onCheck={runDuplicateCheck} />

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
                        <p className="text-sm font-semibold text-[var(--color-foreground)]">{n(match.fullName)}</p>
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

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button size="lg" type="submit">{saving ? tr("modulesPage.saving") : tr("modulesPage.createPatientRecord")}</Button>
          <Link to="/patients">
            <Button asChild className="w-full" size="lg" variant="secondary">{tr("modulesPage.backPatientList")}</Button>
          </Link>
        </div>
      </form>
    </div>
  );
}

