import { Card, CardContent, CardHeader } from "../ui/Card";
import { tr } from "../../i18n";

export function ActivityTimeline({ activities = [] }) {
  return (
    <Card>
      <CardHeader
        description={tr("staffDash.designedEvolveIntoFull")}
        eyebrow={tr("staffDash.activityFeed")}
        title={tr("staffDash.operationalAuditHighlights")}
      />

      <CardContent className="space-y-5">
        {activities.map((activity, index) => (
          <div key={`${activity.time}-${activity.title}-${index}`} className="flex gap-4">
            <div className="flex flex-col items-center">
              <div className="h-3 w-3 rounded-full bg-[var(--color-brand)]" />
              <div className="mt-2 h-full w-px bg-[var(--color-border)]" />
            </div>
            <div className="pb-4">
              <p className="text-sm font-medium text-[var(--color-foreground-muted)]">{activity.time}</p>
              <h4 className="mt-1 font-semibold text-[var(--color-foreground)]">{activity.title}</h4>
              <p className="mt-1 text-sm text-[var(--color-foreground-muted)]">{activity.note}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
