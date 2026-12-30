import { useCallback, useEffect, useState } from "react";
import { FiCalendar, FiEdit2, FiPlus, FiXCircle } from "react-icons/fi";
import { GiPill } from "react-icons/gi";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { useConfirm } from "../ui/ConfirmDialog";
import { EmptyState, ErrorState } from "../ui/EmptyState";
import { SkeletonRows } from "../ui/Skeleton";
import { getErrorMessage, useToast } from "../ui/Toast";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { formatDateTime, relativeDay } from "../../utils/care-plan";
import { AdherenceSummary } from "./AdherenceSummary";
import { MedicationDialog } from "./MedicationDialog";
import { MedicineItem } from "./MedicineItem";
import { NextVisitDialog } from "./NextVisitDialog";
import { tr } from "../../i18n";
import { n } from "../../utils/names";
import { useTranslation } from "react-i18next";

const EDITOR_ROLES = ["admin", "doctor"];

/**
 * Doctor's view of a patient's care plan: the next visit and medicine
 * courses that drive the patient's reminders. Other staff see it read-only.
 */
export function CarePlanCard({ patientId, patientName }) {
  useTranslation(); // draws again when Tamil names arrive
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const canEdit = EDITOR_ROLES.includes(user?.role);

  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [visitDialogOpen, setVisitDialogOpen] = useState(false);
  const [medicineDialog, setMedicineDialog] = useState({ open: false, medicine: null });
  const [showPast, setShowPast] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const response = await api.get(`/patients/${patientId}/care-plan`);
      setPlan(response.data.data);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    load();
  }, [load]);

  async function cancelVisit() {
    const ok = await confirm({
      get title() { return tr("carePlan.cancelNextVisit"); },
      message: tr("carePlan.cancelVisitMessage", { name: patientName, when: formatDateTime(plan.nextVisit.scheduledAt) }),
      get confirmLabel() { return tr("carePlan.cancelVisit"); },
      get cancelLabel() { return tr("carePlan.keepVisit"); },
    });
    if (!ok) return;
    setBusyId("visit");
    try {
      const response = await api.post(`/patients/${patientId}/care-plan/next-visit/cancel`, {});
      setPlan(response.data.data);
      toast.success(tr("carePlan.nextVisitCancelled"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  }

  async function stopMedicine(medicine) {
    const ok = await confirm({
      title: tr("carePlan.stopTitle", { name: medicine.name }),
      get message() { return tr("carePlan.remainingDoseRemindersWill"); },
      get confirmLabel() { return tr("carePlan.stopMedicine"); },
      get cancelLabel() { return tr("carePlan.keepIt"); },
    });
    if (!ok) return;
    setBusyId(medicine.id);
    try {
      const response = await api.post(`/patients/${patientId}/care-plan/medications/${medicine.id}/stop`, {});
      setPlan(response.data.data);
      toast.success(`${medicine.name} stopped`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  }

  const nextVisit = plan?.nextVisit;
  const active = plan?.medications.active || [];
  const past = plan?.medications.past || [];

  return (
    <Card>
      <CardHeader
        description={tr("carePlan.nextVisitMedicinesPatient")}
        title={tr("carePlan.carePlanReminders")}
      />
      <CardContent className="space-y-6">
        {loading && !plan ? <SkeletonRows rows={3} /> : null}
        {failed ? <ErrorState onRetry={load} title={tr("carePlan.couldnTLoadCare")} /> : null}

        {plan ? (
          <>
            {/* Next visit ------------------------------------------------- */}
            <section aria-labelledby="next-visit-heading">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-fg" id="next-visit-heading">
                  {tr("carePlan.nextVisit")}
                </h3>
                {canEdit && !nextVisit ? (
                  <Button onClick={() => setVisitDialogOpen(true)} size="sm" variant="secondary">
                    <FiCalendar aria-hidden="true" size={14} />
                    {tr("carePlan.setNextVisit")}
                  </Button>
                ) : null}
              </div>

              {nextVisit ? (
                <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-muted p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-fg">{formatDateTime(nextVisit.scheduledAt)}</p>
                      {nextVisit.isOverdue ? (
                        <Badge tone="danger">{tr("carePlan.overdue")}</Badge>
                      ) : (
                        <Badge tone="brand">{relativeDay(nextVisit.scheduledAt)}</Badge>
                      )}
                    </div>
                    {nextVisit.reason ? <p className="text-sm text-fg">{nextVisit.reason}</p> : null}
                    {nextVisit.notes ? <p className="text-sm text-fg-secondary">{nextVisit.notes}</p> : null}
                    <p className="text-xs text-fg-muted">
                      {tr("carePlan.setBy", { name: n(nextVisit.doctorName) || tr("carePlan.clinic") })}
                      {nextVisit.rescheduleCount ? ` · moved ${nextVisit.rescheduleCount}×` : ""}
                    </p>
                  </div>
                  {canEdit ? (
                    <div className="flex shrink-0 gap-2">
                      <Button onClick={() => setVisitDialogOpen(true)} size="sm" variant="secondary">
                        <FiEdit2 aria-hidden="true" size={14} />
                        {tr("carePlan.change")}
                      </Button>
                      <Button loading={busyId === "visit"} onClick={cancelVisit} size="sm" variant="ghost">
                        <FiXCircle aria-hidden="true" size={14} />
                        {tr("carePlan.cancel")}
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-line-strong p-3 text-sm text-fg-muted">
                  {tr("carePlan.noNextVisitScheduled")}
                  {plan.lastVisitPlan?.status === "missed" ? " The last planned visit was missed." : ""}
                </p>
              )}
            </section>

            {/* Adherence (what the patient marked as taken in the app) ---- */}
            {plan.adherence?.due ? (
              <section aria-labelledby="adherence-heading">
                <h3 className="mb-2 text-sm font-semibold text-fg" id="adherence-heading">
                  {tr("carePlan.dosesTakenLast7")}
                </h3>
                <AdherenceSummary adherence={plan.adherence} />
                <p className="mt-2 text-xs text-fg-muted">Based on doses the patient marks as "Taken" in the app.</p>
              </section>
            ) : null}

            {/* Medicines -------------------------------------------------- */}
            <section aria-labelledby="medicines-heading">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-fg" id="medicines-heading">
                  {tr("carePlan.medicines")} {active.length ? <span className="font-normal text-fg-muted">({tr("carePlan.activeCount", { count: active.length })})</span> : null}
                </h3>
                {canEdit ? (
                  <Button onClick={() => setMedicineDialog({ open: true, medicine: null })} size="sm" variant="secondary">
                    <FiPlus aria-hidden="true" size={14} />
                    {tr("carePlan.addMedicine")}
                  </Button>
                ) : null}
              </div>

              {active.length ? (
                <ul className="space-y-2">
                  {active.map((medicine) => (
                    <MedicineItem
                      key={medicine.id}
                      actions={
                        canEdit ? (
                          <>
                            <Button
                              aria-label={tr("carePlan.editOne", { name: medicine.name })}
                              onClick={() => setMedicineDialog({ open: true, medicine })}
                              size="sm"
                              variant="secondary"
                            >
                              <FiEdit2 aria-hidden="true" size={14} />
                              {tr("carePlan.edit")}
                            </Button>
                            <Button
                              aria-label={tr("carePlan.stopOne", { name: medicine.name })}
                              loading={busyId === medicine.id}
                              onClick={() => stopMedicine(medicine)}
                              size="sm"
                              variant="ghost"
                            >
                              {tr("carePlan.stop")}
                            </Button>
                          </>
                        ) : null
                      }
                      medicine={medicine}
                    />
                  ))}
                </ul>
              ) : (
                <EmptyState
                  compact
                  description={canEdit ? tr("carePlan.addMedicineStartDaily") : tr("carePlan.noMedicinesScheduled")}
                  icon={GiPill}
                  title={tr("carePlan.noActiveMedicines")}
                />
              )}

              {past.length ? (
                <div className="mt-3">
                  <Button aria-expanded={showPast} onClick={() => setShowPast((value) => !value)} size="sm" variant="ghost">
                    {showPast ? tr("carePlan.hidePast", { count: past.length }) : tr("carePlan.showPast", { count: past.length })}
                  </Button>
                  {showPast ? (
                    <ul className="mt-2 space-y-2">
                      {past.map((medicine) => (
                        <MedicineItem key={medicine.id} medicine={medicine} />
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </section>
          </>
        ) : null}
      </CardContent>

      <NextVisitDialog
        current={nextVisit}
        onClose={() => setVisitDialogOpen(false)}
        onSaved={setPlan}
        open={visitDialogOpen}
        patientId={patientId}
      />
      <MedicationDialog
        medicine={medicineDialog.medicine}
        onClose={() => setMedicineDialog({ open: false, medicine: null })}
        onSaved={setPlan}
        open={medicineDialog.open}
        patientId={patientId}
      />
    </Card>
  );
}
