import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { FiAlertTriangle, FiCalendar, FiCheckCircle, FiDownload, FiPlay, FiUsers } from "react-icons/fi";
import { ConsultationForm } from "../../components/consultation/ConsultationForm";
import { NextVisitDialog } from "../../components/care-plan/NextVisitDialog";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { EmptyState, ErrorState } from "../../components/ui/EmptyState";
import { PageHeader } from "../../components/ui/PageHeader";
import { SkeletonRows } from "../../components/ui/Skeleton";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useAuth } from "../../context/AuthContext";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { getSocket } from "../../services/socket";
import { downloadFile } from "../../utils/download";
import { n } from "../../utils/names";

const EVENTS = ["queue:updated", "queue:token-created", "queue:called", "queue:completed"];

/** The doctor's desk: call the next token, write the visit, prescribe, order tests, finish. */
export function ConsultationPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { user } = useAuth();
  const doctorId = user?.sub || user?._id;
  const { data, loading, error, reload } = useApi("/queue", user?.role === "doctor" ? { doctorId } : {}, { every: 30000 });
  const [finished, setFinished] = useState(null); // the visit just saved
  const [chosenId, setChosenId] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    const socket = getSocket();
    if (doctorId) socket.emit("subscribe:doctor", doctorId);
    const refresh = () => reload({ quiet: true });
    EVENTS.forEach((event) => socket.on(event, refresh));
    return () => EVENTS.forEach((event) => socket.off(event, refresh));
  }, [doctorId, reload]);

  const queue = useMemo(() => data || [], [data]);
  const inRoom = queue.filter((item) => item.status === "in_consultation");
  const current = finished ? null : inRoom.find((item) => item._id === chosenId) || inRoom[0];
  const next = queue.filter((item) => ["called", "waiting"].includes(item.status)).sort((a, b) => (a.status === "called" ? -1 : 0) - (b.status === "called" ? -1 : 0));
  const doneCount = queue.filter((item) => item.status === "completed").length;

  async function start(item) {
    setBusy(item._id);
    try {
      if (item.status === "waiting") await api.post(`/queue/${item._id}/status`, { status: "called" });
      await api.post("/consultations/start", { queueEntryId: item._id });
      setFinished(null);
      setChosenId(item._id);
    } catch (problem) {
      toast.error(getErrorMessage(problem));
    } finally {
      await reload({ quiet: true });
      setBusy("");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader description={t("consult.description")} title={t("consult.title")} />
      {error && !data ? <ErrorState description={error} onRetry={reload} /> : null}
      {loading && !data ? <SkeletonRows rows={5} /> : null}
      {data ? (
        <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
          <div className="min-w-0 space-y-6">
            {finished ? <FinishedCard onNextPatient={next[0] ? () => start(next[0]) : null} result={finished} starting={Boolean(busy)} /> : null}
            {current ? (
              <>
                <PatientSummary entry={current} />
                <ConsultationForm
                  key={current._id}
                  entry={current}
                  onDone={(result) => {
                    setFinished({ ...result, patientName: current.patientName, patientId: current.patientId });
                    reload({ quiet: true });
                    window.scrollTo({ top: 0 });
                  }}
                />
              </>
            ) : null}
            {!current && !finished ? <EmptyState description={next.length ? t("consult.startHint") : t("consult.nobodyHint")} icon={FiUsers} title={next.length ? t("consult.nobodyInRoom") : t("consult.nobodyWaiting")} /> : null}
          </div>

          <Card className="order-first xl:order-none">
            <CardHeader description={t("consult.seenToday", { count: doneCount })} title={t("consult.waiting", { count: next.length })} />
            <CardContent>
              {inRoom.length > 1 ? (
                <ul className="mb-4 space-y-2">
                  {inRoom.map((item) => (
                    <li key={item._id}>
                      <Button className="w-full" onClick={() => (setFinished(null), setChosenId(item._id))} size="sm" variant={item._id === current?._id ? "primary" : "secondary"}>
                        {item.displayToken} · {n(item.patientName)}
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}
              {next.length ? (
                <ul className="divide-y divide-line">
                  {next.slice(0, 8).map((item) => (
                    <li key={item._id} className="flex flex-wrap items-center gap-3 py-3">
                      <span className="font-semibold tabular-nums text-fg">{item.displayToken}</span>
                      <span className="min-w-0 flex-1 text-sm">
                        <span className="block font-medium text-fg">{n(item.patientName)}</span>
                        {item.priority === "emergency" ? <Badge tone="danger">{t("dashboard.queueStatus.emergency")}</Badge> : null}
                      </span>
                      <Button aria-label={t("consult.startWith", { name: n(item.patientName) })} loading={busy === item._id} onClick={() => start(item)} size="sm" variant="secondary">
                        <FiPlay aria-hidden="true" /> {t("consult.start")}
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-fg-muted">{t("consult.nobodyWaiting")}</p>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

/** Who is in the room, with allergies impossible to miss. */
function PatientSummary({ entry }) {
  const { t } = useTranslation();
  const { data: patient } = useApi(`/patients/${entry.patientId}`);
  const record = patient?.patient || patient;
  const flags = record?.medicalFlags || {};
  const lists = [["conditions", flags.chronicDiseases], ["taking", flags.currentMedications]].filter(([, items]) => items?.length);
  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-fg-muted">
              {entry.displayToken} · {entry.patientId}
            </p>
            <h2 className="text-xl font-semibold text-fg">{n(entry.patientName)}</h2>
          </div>
          <Link target="_blank" to={`/patients/${entry.patientId}?tab=timeline`}>
            <Button asChild size="sm" variant="secondary">
              {t("consult.openRecord")}
            </Button>
          </Link>
        </div>
        {flags.allergies?.length ? (
          <p className="flex items-start gap-2 rounded-lg bg-danger-soft p-3 text-sm font-medium text-danger" role="alert">
            <FiAlertTriangle aria-hidden="true" className="mt-0.5 shrink-0" /> {t("consult.allergies", { list: flags.allergies.join(", ") })}
          </p>
        ) : null}
        {lists.map(([key, items]) => (
          <p key={key} className="text-sm text-fg-secondary">
            <span className="font-medium text-fg">{t(`consult.${key}`)}:</span> {items.join(", ")}
          </p>
        ))}
      </CardContent>
    </Card>
  );
}

function FinishedCard({ result, onNextPatient, starting }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [visitOpen, setVisitOpen] = useState(false);
  const [nextVisit, setNextVisit] = useState(null);
  const number = result.prescription?.prescriptionNumber;

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-3" role="status">
          <FiCheckCircle aria-hidden="true" className="mt-0.5 shrink-0 text-success" size={24} />
          <div>
            <h2 className="text-lg font-semibold text-fg">{t("consult.done", { name: n(result.patientName) })}</h2>
            <p className="text-sm text-fg-secondary">
              {[number ? t("consult.sentToPharmacy") : "", result.labRequests?.length ? t("consult.sentToLab", { count: result.labRequests.length }) : ""].filter(Boolean).join(" ") || t("consult.saved")}
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {onNextPatient ? (
            <Button loading={starting} onClick={onNextPatient}>
              <FiPlay aria-hidden="true" /> {t("consult.nextPatient")}
            </Button>
          ) : null}
          <Button onClick={() => setVisitOpen(true)} variant="secondary">
            <FiCalendar aria-hidden="true" /> {nextVisit ? t("consult.nextVisitSet") : t("consult.setNextVisit")}
          </Button>
          {number ? (
            <Button onClick={() => downloadFile(`/patients/${result.patientId}/prescriptions/${encodeURIComponent(number)}/pdf`, `${number}.pdf`).catch((error) => toast.error(getErrorMessage(error)))} variant="secondary">
              <FiDownload aria-hidden="true" /> {t("profile.downloadPrescription")}
            </Button>
          ) : null}
        </div>
      </CardContent>
      <NextVisitDialog current={nextVisit} onClose={() => setVisitOpen(false)} onSaved={(plan) => setNextVisit(plan?.nextVisit || null)} open={visitOpen} patientId={result.patientId} />
    </Card>
  );
}
