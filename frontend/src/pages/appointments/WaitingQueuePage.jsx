import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { api } from "../../services/api";
import { createPublicDisplaySocket } from "../../services/socket";
import { Badge } from "../../components/ui/Badge";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { PageHeader } from "../../components/ui/PageHeader";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { tr } from "../../i18n";

function QueueColumn({ title, items }) {
  return (
    <Card>
      <CardHeader eyebrow={tr("queueStaff.waitingHall")} title={title} />
      <CardContent className="space-y-3">
        {items.length ? (
          items.map((item) => (
            <div
              key={item._id}
              className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.26em] text-[var(--color-foreground-muted)]">
                    {item.department}
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-[var(--color-foreground)]">{item.displayToken}</p>
                  <p className="mt-1 text-sm text-[var(--color-foreground-muted)]">
                    {tr("queueStaff.room")}: {item.consultationRoom || item.department}
                  </p>
                </div>
                <Badge tone={item.status === "called" ? "info" : item.status === "in_consultation" ? "warning" : "neutral"}>
                  {item.status.replaceAll("_", " ")}
                </Badge>
              </div>
            </div>
          ))
        ) : (
          <p className="text-sm text-[var(--color-foreground-muted)]">{tr("queueStaff.noTokensDisplayRight")}</p>
        )}
      </CardContent>
    </Card>
  );
}

export function WaitingQueuePage({ publicMode = false }) {
  const location = useLocation();
  const [queue, setQueue] = useState([]);

  useEffect(() => {
    async function loadQueue() {
      try {
        const response = await api.get("/queue/public");
        setQueue(response.data.data);
      } catch {
        setQueue([]);
      }
    }

    loadQueue();

    const socket = createPublicDisplaySocket();
    socket.emit("subscribe:department", "General OP");
    socket.on("queue:updated", loadQueue);
    socket.on("queue:token-created", loadQueue);
    socket.on("queue:called", loadQueue);
    socket.on("queue:completed", loadQueue);

    return () => {
      socket.off("queue:updated", loadQueue);
      socket.off("queue:token-created", loadQueue);
      socket.off("queue:called", loadQueue);
      socket.off("queue:completed", loadQueue);
      socket.close();
    };
  }, []);

  const grouped = useMemo(
    () => ({
      current: queue.filter((item) => item.status === "in_consultation"),
      called: queue.filter((item) => item.status === "called"),
      waiting: queue.filter((item) => item.status === "waiting"),
      completed: queue.filter((item) => item.status === "completed").slice(-6).reverse(),
    }),
    [queue],
  );

  const wrapperClassName = publicMode
    ? "min-h-screen bg-[radial-gradient(circle_at_top,_rgba(107,211,136,0.18),_transparent_35%),linear-gradient(135deg,#08120d,#102118_52%,#173020)] px-6 py-8 text-white"
    : "space-y-6";

  return (
    <div className={wrapperClassName}>
      {publicMode ? (
        <section className="mx-auto mb-8 max-w-7xl rounded-xl border border-white/10 bg-white/5 p-6 backdrop-blur">
          <p className="text-sm uppercase tracking-[0.32em] text-emerald-200/80">{tr("queueStaff.ruralHealthManagementSystem")}</p>
          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className="text-4xl font-semibold tracking-tight">{tr("queueStaff.liveTokenDisplay")}</h1>
              <p className="mt-2 text-base text-emerald-50/80">
                {tr("queueStaff.pleaseWaitTokenCalled")}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-emerald-50/80">
              {tr("queueStaff.autoRefreshEnabledThrough")}
            </div>
          </div>
        </section>
      ) : (
        <PageHeader
          breadcrumbs={getBreadcrumbs(location.pathname)}
          description={tr("queueStaff.privacySafeWaitingHall")}
          eyebrow={tr("queueStaff.publicDisplay")}
          title={tr("queueStaff.waitingHallDisplay")}
        />
      )}

      <section className="mx-auto grid max-w-7xl gap-6 xl:grid-cols-2">
        <QueueColumn items={grouped.current} title={tr("queueStaff.currentlyConsulting")} />
        <QueueColumn items={grouped.called} title={tr("queueStaff.calledNext")} />
        <QueueColumn items={grouped.waiting} title={tr("queueStaff.waiting")} />
        <QueueColumn items={grouped.completed} title={tr("queueStaff.recentlyCompleted")} />
      </section>
    </div>
  );
}
