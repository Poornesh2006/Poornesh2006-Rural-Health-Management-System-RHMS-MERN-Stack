import { useEffect, useState } from "react";
import { api, saving } from "../../services/api";
import { Badge } from "../../components/ui/Badge";
import { PatientIdField } from "../../components/patients/PatientPicker";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { PageHeader } from "../../components/ui/PageHeader";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { tr } from "../../i18n";
import { n } from "../../utils/names";
import { useTranslation } from "react-i18next";

export function AiGovernancePage() {
  useTranslation(); // draws again when Tamil names arrive
  const [governance, setGovernance] = useState({ usage: 0, failures: 0, approvalRate: 0, items: [], disclaimer: "" });
  const [patientId, setPatientId] = useState("");
  const [summary, setSummary] = useState(null);
  const [duplicates, setDuplicates] = useState(null);

  async function loadGovernance() {
    const response = await api.get("/platform/ai/governance");
    setGovernance(response.data.data);
  }

  useEffect(() => {
    loadGovernance().catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={getBreadcrumbs("/ai-governance")}
        description={tr("systemPages.safeAiAssistanceRemains")}
        eyebrow={tr("systemPages.aiGovernance")}
        title={tr("systemPages.aiReviewSafetyControls")}
      />

      <Card>
        <CardHeader eyebrow={tr("systemPages.policy")} title={tr("systemPages.reviewOnlyAi")} />
        <CardContent className="space-y-3">
          <p className="text-sm text-[var(--color-foreground-muted)]">{governance.disclaimer}</p>
          <div className="flex flex-wrap gap-3">
            <Badge tone="info">{tr("systemPages.usage")}: {governance.usage}</Badge>
            <Badge tone="warning">{tr("systemPages.rejected")}: {governance.failures}</Badge>
            <Badge tone="success">{tr("systemPages.approvalRate")}: {(governance.approvalRate * 100).toFixed(0)}%</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader eyebrow={tr("systemPages.visitSummary")} title={tr("systemPages.generateDraftSummary")} />
        <CardContent className="space-y-4">
          <PatientIdField onChange={setPatientId} value={patientId} />
          <div className="flex gap-2">
            <Button onClick={async () => { const response = await api.post("/platform/ai/visit-summary", { patientId }); setSummary(response.data.data); await loadGovernance(); }} size="md" type="button">{tr("systemPages.generate")}</Button>
            <Button onClick={async () => { const response = await api.get("/platform/ai/duplicates"); setDuplicates(response.data.data); await loadGovernance(); }} size="md" type="button" variant="secondary">{tr("systemPages.checkDuplicates")}</Button>
          </div>
          {summary ? (
            <div className="rounded-2xl border border-[var(--color-border)] p-4">
              <p className="text-xs uppercase tracking-[0.16em] text-[var(--color-brand)]">{summary.disclaimer}</p>
              <p className="mt-3 text-sm leading-7 text-[var(--color-foreground-muted)]">{summary.draft}</p>
              <div className="mt-3 flex gap-2">
                <Button onClick={async () => { await saving.post(`/platform/ai/reviews/${summary.auditId}`, { status: "accepted" }); await loadGovernance(); }} size="sm" type="button">{tr("systemPages.accept")}</Button>
                <Button onClick={async () => { await saving.post(`/platform/ai/reviews/${summary.auditId}`, { status: "rejected", notes: "Rejected during review" }); await loadGovernance(); }} size="sm" type="button" variant="danger">{tr("systemPages.reject")}</Button>
              </div>
            </div>
          ) : null}
          {duplicates ? (
            <div className="space-y-3">
              {duplicates.matches.map((item, index) => (
                <div key={`${item.left.patientId}-${item.right.patientId}-${index}`} className="rounded-2xl border border-[var(--color-border)] p-4">
                  <p className="font-semibold text-[var(--color-foreground)]">{n(item.left.fullName)} / {n(item.right.fullName)}</p>
                  <p className="text-sm text-[var(--color-foreground-muted)]">{tr("systemPages.score")}: {item.score} • {tr("systemPages.matched", { fields: item.matchedFields.map((field) => tr(`systemPages.matchedField.${field}`)).join(", ") })}</p>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
