import { FiActivity, FiAlertCircle, FiClock, FiShield } from "react-icons/fi";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { Badge } from "../ui/Badge";
import { tr, codeLabel } from "../../i18n";

const highlights = [
  {
    icon: FiAlertCircle,
    get title() { return tr("staffDash.highRiskCohort"); },
    get detail() { return tr("staffDash.n12AntenatalDiabeticPatients"); },
    tone: "warning",
  },
  {
    icon: FiClock,
    get title() { return tr("staffDash.followUpAdherence"); },
    get detail() { return tr("staffDash.n84ScheduledFollowUps"); },
    tone: "info",
  },
  {
    icon: FiShield,
    get title() { return tr("staffDash.clinicalReadiness"); },
    get detail() { return tr("staffDash.allTriageCountersActive"); },
    tone: "success",
  },
  {
    icon: FiActivity,
    get title() { return tr("staffDash.villageSurveillance"); },
    get detail() { return tr("staffDash.melaurShowsMildSpike"); },
    tone: "brand",
  },
];

export function CareHighlights() {
  return (
    <Card>
      <CardHeader
        description={tr("staffDash.designSystemBackedModule")}
        eyebrow={tr("staffDash.clinicalSignals")}
        title={tr("staffDash.whatNeedsAttentionRight")}
      />
      <CardContent className="grid gap-4 md:grid-cols-2">
        {highlights.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.title}
              className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="rounded-2xl bg-[var(--color-surface-strong)] p-3 shadow-[var(--shadow-quiet)]">
                  <Icon className="text-[var(--color-brand)]" size={18} />
                </span>
                <Badge tone={item.tone}>{codeLabel(item.tone)}</Badge>
              </div>
              <h4 className="mt-4 text-lg font-semibold text-[var(--color-foreground)]">{item.title}</h4>
              <p className="mt-2 text-sm leading-6 text-[var(--color-foreground-muted)]">{item.detail}</p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
