import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { FiAlertTriangle, FiCamera, FiMonitor, FiPhoneCall, FiPlay, FiSkipForward } from "react-icons/fi";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { Dialog } from "../../components/ui/Dialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { SkeletonRows } from "../../components/ui/Skeleton";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useAuth } from "../../context/AuthContext";
import { codeLabel } from "../../i18n";
import { api } from "../../services/api";
import { offlineDb } from "../../services/offline-db";
import { getSocket } from "../../services/socket";
import { n } from "../../utils/names";

const EVENTS = ["queue:updated", "queue:token-created", "queue:called", "queue:completed"];
const SECTIONS = [
  { key: "waiting", statuses: ["waiting"] },
  { key: "called", statuses: ["called"] },
  { key: "currentlyConsulting", statuses: ["in_consultation"] },
  { key: "skipped", statuses: ["skipped"] },
  { key: "completed", statuses: ["completed"] },
];

/** Today's tokens for staff: call the next patient, skip, recall, mark urgent, start the visit. */
export function QueuePage() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [queue, setQueue] = useState(null);
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState("");
  const [urgent, setUrgent] = useState(null); // the patient being moved to the front
  const [reason, setReason] = useState("");

  async function loadQueue() {
    try {
      const response = await api.get("/queue");
      setQueue(response.data.data);
      setOffline(false);
      await offlineDb.set("cachedQueue", "live-queue", response.data.data);
    } catch {
      setQueue((await offlineDb.get("cachedQueue", "live-queue")) || []);
      setOffline(true);
    }
  }

  useEffect(() => {
    loadQueue();
    const socket = getSocket();
    socket.emit("subscribe:role", user?.role);
    EVENTS.forEach((event) => socket.on(event, loadQueue));
    // In case the live connection drops.
    const timer = window.setInterval(() => document.visibilityState === "visible" && loadQueue(), 30000);
    return () => {
      EVENTS.forEach((event) => socket.off(event, loadQueue));
      window.clearInterval(timer);
    };
  }, [user?.role]);

  async function run(item, action) {
    setBusy(item._id);
    try {
      await action();
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error));
      return false;
    } finally {
      setBusy("");
      loadQueue();
    }
  }

  const setStatus = (item, status) => run(item, () => api.post(`/queue/${item._id}/status`, { status }));
  const canConsult = ["admin", "doctor"].includes(user?.role);

  async function start(item) {
    if (await run(item, () => api.post("/consultations/start", { queueEntryId: item._id }))) navigate("/doctors");
  }

  async function markUrgent(event) {
    event.preventDefault();
    const done = await run(urgent, () => api.post(`/queue/${urgent._id}/priority`, { priority: "emergency", emergencyReason: reason.trim() }));
    if (done) setUrgent(null);
  }

  function actionsFor(item) {
    const disabled = busy === item._id;
    if (item.status === "waiting") {
      return (
        <>
          <Button disabled={disabled} onClick={() => setStatus(item, "called")} size="sm">
            <FiPhoneCall aria-hidden="true" /> {t("queueStaff.call")}
          </Button>
          <Button disabled={disabled} onClick={() => setStatus(item, "skipped")} size="sm" variant="secondary">
            <FiSkipForward aria-hidden="true" /> {t("queueStaff.skip")}
          </Button>
          {item.priority !== "emergency" ? (
            <Button
              disabled={disabled}
              onClick={() => {
                setReason("");
                setUrgent(item);
              }}
              size="sm"
              variant="ghost"
            >
              <FiAlertTriangle aria-hidden="true" /> {t("queueStaff.emergency")}
            </Button>
          ) : null}
        </>
      );
    }
    if (item.status === "called") {
      return (
        <>
          {canConsult ? (
            <Button disabled={disabled} onClick={() => start(item)} size="sm">
              <FiPlay aria-hidden="true" /> {t("queueStaff.startConsultation")}
            </Button>
          ) : null}
          <Button disabled={disabled} onClick={() => setStatus(item, "skipped")} size="sm" variant="secondary">
            <FiSkipForward aria-hidden="true" /> {t("queueStaff.skip")}
          </Button>
        </>
      );
    }
    if (item.status === "skipped") {
      return (
        <Button disabled={disabled} onClick={() => setStatus(item, "called")} size="sm">
          <FiPhoneCall aria-hidden="true" /> {t("queueStaff.recall")}
        </Button>
      );
    }
    return null;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <>
            <a href="/display" rel="noreferrer" target="_blank">
              <Button asChild size="lg" variant="secondary">
                <FiMonitor aria-hidden="true" /> {t("queueStaff.openScreen")}
              </Button>
            </a>
            <Link to="/check-in">
              <Button asChild size="lg">
                <FiCamera aria-hidden="true" /> {t("checkIn.title")}
              </Button>
            </Link>
          </>
        }
        description={offline ? t("queueStaff.offline") : t("queueStaff.description")}
        title={t("queueStaff.liveWaitingQueue")}
      />
      {queue === null ? <SkeletonRows rows={6} /> : null}
      {queue && !queue.length ? <EmptyState description={t("queueStaff.emptyHint")} title={t("queueStaff.empty")} /> : null}
      {queue?.length ? (
        <div className="grid gap-6 xl:grid-cols-2">
          {SECTIONS.map(({ key, statuses }) => {
            const items = queue.filter((item) => statuses.includes(item.status));
            if (!items.length && key !== "waiting") return null;
            return (
              <Card key={key} as="section">
                <CardHeader action={<Badge tone="neutral">{items.length}</Badge>} title={t(`queueStaff.${key}`)} />
                <CardContent>
                  {items.length ? (
                    <ul className="divide-y divide-line">
                      {items.map((item) => (
                        <li key={item._id} className="py-4 first:pt-0 last:pb-0">
                          <div className="flex items-start gap-4">
                            <p className="ui-stat w-20 shrink-0 text-xl font-bold text-primary">{item.displayToken}</p>
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-fg">{n(item.patientName)}</p>
                              <p className="text-sm text-fg-muted">{[n(item.doctorName) || t("queueStaff.doctorPending"), item.department].join(" · ")}</p>
                              {item.emergencyReason ? <p className="text-sm text-danger">{item.emergencyReason}</p> : null}
                            </div>
                            {item.priority !== "normal" ? <Badge tone={item.priority === "emergency" ? "danger" : "warning"}>{codeLabel(item.priority)}</Badge> : null}
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2 empty:hidden">{actionsFor(item)}</div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-fg-muted">{t("queueStaff.noTokensSection")}</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}
      <Dialog
        description={urgent ? t("queueStaff.urgentHint", { name: n(urgent.patientName) }) : ""}
        footer={
          <>
            <Button onClick={() => setUrgent(null)} variant="secondary">
              {t("common.cancel")}
            </Button>
            <Button form="urgent-form" loading={Boolean(busy)} type="submit" variant="danger">
              {t("queueStaff.moveFirst")}
            </Button>
          </>
        }
        onClose={() => setUrgent(null)}
        open={Boolean(urgent)}
        size="sm"
        title={t("queueStaff.emergency")}
      >
        <form id="urgent-form" onSubmit={markUrgent}>
          <Input label={t("queueStaff.urgentReason")} maxLength={200} onChange={(event) => setReason(event.target.value)} required value={reason} />
        </form>
      </Dialog>
    </div>
  );
}
