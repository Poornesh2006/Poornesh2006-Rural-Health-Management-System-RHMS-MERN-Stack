import { useState } from "react";
import { FiDownload, FiSend } from "react-icons/fi";
import { PatientIdField } from "../../components/patients/PatientPicker";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { EmptyState, ErrorState } from "../../components/ui/EmptyState";
import { Input, Select, Textarea } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { SkeletonRows } from "../../components/ui/Skeleton";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useApi } from "../../hooks/useApi";
import { codeLabel, currentLocale, tr } from "../../i18n";
import { api } from "../../services/api";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { downloadFile } from "../../utils/download";
import { n } from "../../utils/names";
import { useTranslation } from "react-i18next";

const EMPTY = { patientId: "", destinationFacility: "", reason: "", clinicalSummary: "", urgency: "routine", patientAgreed: false };
const URGENCY = { routine: "routine", priority: "priority", urgent: "urgent", "emergency-transfer": "emergencyTransfer" };

/** Send a patient to another hospital, with their consent, and follow what happens. */
export function ReferralsPage() {
  useTranslation(); // draws again when Tamil names arrive
  const toast = useToast();
  const { data: referrals, loading, error, reload } = useApi("/platform/referrals");
  const { data: context } = useApi("/platform/context");
  const [form, setForm] = useState(EMPTY);
  const [problems, setProblems] = useState({});
  const [busy, setBusy] = useState("");
  const here = String(context?.activeFacilityId || "");
  const hospitals = (context?.facilities || []).filter((item) => String(item._id) !== here);
  const set = (changes) => {
    setForm((current) => ({ ...current, ...changes }));
    setProblems({});
  };

  async function run(name, action, message) {
    setBusy(name);
    try {
      await action();
      toast.success(message);
      return true;
    } catch (problem) {
      const fields = problem.response?.data?.errors || [];
      setProblems(Object.fromEntries(fields.map((item) => [item.field, item.message])));
      toast.error(getErrorMessage(problem));
      return false;
    } finally {
      setBusy("");
    }
  }

  async function send(event) {
    event.preventDefault();
    if (!form.patientId) {
      setProblems({ patientId: tr("referralsPage.choosePatient") });
      return;
    }
    const sent = await run("send", () => api.post("/platform/referrals", form), tr("referralsPage.sent"));
    if (sent) {
      setForm(EMPTY);
      reload({ quiet: true });
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader breadcrumbs={getBreadcrumbs("/referrals")} description={tr("referralsPage.consentControlledInterFacility")} title={tr("referralsPage.referrals")} />

      <Card>
        <CardHeader title={tr("referralsPage.sendReferral")} />
        <CardContent>
          <form className="grid gap-4 md:grid-cols-2" noValidate onSubmit={send}>
            <PatientIdField error={problems.patientId} onChange={(patientId) => set({ patientId })} value={form.patientId} />
            <Select error={problems.destinationFacility} label={tr("referralsPage.hospital")} onChange={(event) => set({ destinationFacility: event.target.value })} required value={form.destinationFacility}>
              <option value="">{tr("referralsPage.chooseHospital")}</option>
              {hospitals.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name}
                </option>
              ))}
            </Select>
            <Input error={problems.reason} label={tr("referralsPage.reason")} maxLength={300} onChange={(event) => set({ reason: event.target.value })} required value={form.reason} />
            <Select label={tr("referralsPage.urgency")} onChange={(event) => set({ urgency: event.target.value })} value={form.urgency}>
              {Object.entries(URGENCY).map(([value, key]) => (
                <option key={value} value={value}>
                  {tr(`referralsPage.${key}`)}
                </option>
              ))}
            </Select>
            <div className="md:col-span-2">
              <Textarea label={tr("referralsPage.summary")} maxLength={2000} onChange={(event) => set({ clinicalSummary: event.target.value })} rows={3} value={form.clinicalSummary} />
            </div>
            <div className="md:col-span-2">
              <label className="flex min-h-11 items-center gap-3 text-sm text-fg">
                <input checked={form.patientAgreed} className="h-5 w-5 shrink-0" onChange={(event) => set({ patientAgreed: event.target.checked })} type="checkbox" />
                {tr("referralsPage.patientAgreed")}
              </label>
              {problems.patientAgreed ? (
                <p className="text-sm text-danger" role="alert">
                  {problems.patientAgreed}
                </p>
              ) : null}
            </div>
            <div className="md:col-span-2">
              <Button className="w-full sm:w-auto" loading={busy === "send"} type="submit">
                <FiSend aria-hidden="true" /> {tr("referralsPage.createReferral")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader title={tr("referralsPage.existingReferrals")} />
        <CardContent>
          {error && !referrals ? <ErrorState description={error} onRetry={reload} /> : null}
          {loading && !referrals ? <SkeletonRows rows={3} /> : null}
          {referrals && !referrals.length ? <EmptyState compact icon={FiSend} title={tr("referralsPage.none")} /> : null}
          <ul className="divide-y divide-line">
            {(referrals || []).map((item) => (
              <li key={item._id} className="flex flex-wrap items-start justify-between gap-3 py-4">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-semibold text-fg">{n(item.patient?.fullName) || item.referralNumber}</p>
                  <p className="text-sm text-fg-secondary">{item.reason}</p>
                  <p className="text-sm text-fg-muted">
                    {item.destinationFacility?.name} · {new Date(item.sentAt || item.createdAt).toLocaleDateString(currentLocale(), { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
                <Badge tone={item.status === "completed" || item.status === "accepted" ? "success" : item.status === "rejected" ? "danger" : "info"}>{codeLabel(item.status)}</Badge>
                <div className="flex w-full flex-wrap gap-2">
                  {String(item.destinationFacility?._id) === here && item.status === "sent" ? (
                    <Button
                      loading={busy === item._id}
                      onClick={async () => {
                        await run(item._id, () => api.post(`/platform/referrals/${item._id}/status`, { status: "accepted" }), tr("referralsPage.acceptedMessage"));
                        reload({ quiet: true });
                      }}
                      size="sm"
                    >
                      {tr("referralsPage.accept")}
                    </Button>
                  ) : null}
                  <Button onClick={() => downloadFile(`/platform/referrals/${item._id}/pdf`, `${item.referralNumber}.pdf`).catch((problem) => toast.error(getErrorMessage(problem)))} size="sm" variant="secondary">
                    <FiDownload aria-hidden="true" /> {tr("referralsPage.letter")}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
