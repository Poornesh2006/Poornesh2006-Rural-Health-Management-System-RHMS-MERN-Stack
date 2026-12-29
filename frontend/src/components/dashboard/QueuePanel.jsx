import { Badge } from "../ui/Badge";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { DataTable } from "../ui/DataTable";
import { tr } from "../../i18n";

export function QueuePanel({ items = [] }) {
  const queueColumns = [
    { key: "service", get label() { return tr("queueStaff.service"); } },
    { key: "average", get label() { return tr("queueStaff.averageWait"); } },
    { key: "throughput", get label() { return tr("queueStaff.todaySThroughput"); } },
  ];

  return (
    <Card>
      <CardHeader
        action={<Badge tone="success">{tr("queueStaff.queueActive")}</Badge>}
        description={tr("queueStaff.priorityTriageEmergencyRouting")}
        eyebrow={tr("queueStaff.liveQueue")}
        title={tr("queueStaff.consultationFlowTokenPriority")}
      />

      <CardContent className="space-y-4">
        {items.map((item) => (
          <article
            key={item.token}
            className="flex flex-col gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-4 md:flex-row md:items-center md:justify-between"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--color-foreground-muted)]">
                {tr("queueStaff.token")} {item.token}
              </p>
              <h4 className="mt-2 text-lg font-semibold text-[var(--color-foreground)]">{item.name}</h4>
              <p className="mt-1 text-sm text-[var(--color-foreground-muted)]">{item.reason}</p>
            </div>
            <Badge
              tone={
                item.status === "Emergency"
                  ? "danger"
                  : item.status === "Priority"
                    ? "warning"
                    : "neutral"
              }
            >
              {item.status}
            </Badge>
          </article>
        ))}

        <DataTable columns={queueColumns} rows={items.length ? [{ service: "Live queue", average: `${Math.round(items.reduce((sum, item) => sum + item.estimatedWaitMinutes, 0) / items.length)} min`, throughput: String(items.length) }] : []} />
      </CardContent>
    </Card>
  );
}
