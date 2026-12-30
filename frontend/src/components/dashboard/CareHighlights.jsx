import { FiActivity, FiAlertCircle, FiClock, FiMapPin } from "react-icons/fi";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { Badge } from "../ui/Badge";
import { tr } from "../../i18n";

/** Turns the server's clinical figures into four cards (each with a tone). */
function buildSignals(signals) {
  const { longTermConditions, followUpAdherence, outOfRangeReadings, busiestVillage } = signals;
  const adherence = followUpAdherence.percent;
  const villageTrend = busiestVillage ? busiestVillage.thisWeek - busiestVillage.lastWeek : 0;

  return [
    {
      key: "longTerm",
      icon: FiAlertCircle,
      title: tr("staffDash.signals.longTermTitle"),
      detail: tr("staffDash.signals.longTermDetail", { count: longTermConditions.patients }),
      tone: "info",
      badge: tr("staffDash.signals.badgeOngoing"),
    },
    {
      key: "followUp",
      icon: FiClock,
      title: tr("staffDash.followUpAdherence"),
      detail:
        adherence === null
          ? tr("staffDash.signals.followUpNone")
          : tr("staffDash.signals.followUpDetail", { percent: adherence, completed: followUpAdherence.completed, missed: followUpAdherence.missed }),
      tone: adherence === null || adherence - 80 >= 0 ? "success" : "warning",
      badge: adherence === null || adherence - 80 >= 0 ? tr("staffDash.signals.badgeOnTrack") : tr("staffDash.signals.badgeReview"),
    },
    {
      key: "readings",
      icon: FiActivity,
      title: tr("staffDash.signals.readingsTitle"),
      detail: outOfRangeReadings.readings
        ? tr("staffDash.signals.readingsDetail", { count: outOfRangeReadings.readings, patients: outOfRangeReadings.patients, urgent: outOfRangeReadings.urgent })
        : tr("staffDash.signals.readingsNone"),
      tone: outOfRangeReadings.urgent ? "danger" : outOfRangeReadings.readings ? "warning" : "success",
      badge: outOfRangeReadings.urgent ? tr("staffDash.signals.badgeUrgent") : outOfRangeReadings.readings ? tr("staffDash.signals.badgeReview") : tr("staffDash.signals.badgeOnTrack"),
    },
    {
      key: "village",
      icon: FiMapPin,
      title: tr("staffDash.villageSurveillance"),
      detail: busiestVillage
        ? tr(villageTrend > 0 ? "staffDash.signals.villageUp" : "staffDash.signals.villageSteady", {
            village: busiestVillage.village,
            count: busiestVillage.thisWeek,
            previous: busiestVillage.lastWeek,
          })
        : tr("staffDash.signals.villageNone"),
      tone: villageTrend > 0 ? "warning" : "brand",
      badge: villageTrend > 0 ? tr("staffDash.signals.badgeRising") : tr("staffDash.signals.badgeSteady"),
    },
  ];
}

/** "What needs attention": figures worked out from the clinic's records. */
export function CareHighlights({ signals }) {
  if (!signals) return null;

  return (
    <Card>
      <CardHeader description={tr("staffDash.signals.description")} eyebrow={tr("staffDash.clinicalSignals")} title={tr("staffDash.whatNeedsAttentionRight")} />
      <CardContent className="grid gap-4 md:grid-cols-2">
        {buildSignals(signals).map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.key} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-4">
              <div className="flex items-start justify-between gap-3">
                <span className="rounded-2xl bg-[var(--color-surface-strong)] p-3 shadow-[var(--shadow-quiet)]">
                  <Icon className="text-[var(--color-brand)]" size={18} />
                </span>
                <Badge tone={item.tone}>{item.badge}</Badge>
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[var(--color-foreground)]">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--color-foreground-muted)]">{item.detail}</p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
