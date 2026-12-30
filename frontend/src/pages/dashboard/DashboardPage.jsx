import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { FiAlertTriangle, FiCalendar, FiPackage, FiUserPlus, FiUsers } from "react-icons/fi";
import { ActivityTimeline } from "../../components/dashboard/ActivityTimeline";
import { CareHighlights } from "../../components/dashboard/CareHighlights";
import { QuickActions } from "../../components/dashboard/QuickActions";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { EmptyState, ErrorState } from "../../components/ui/EmptyState";
import { PageHeader } from "../../components/ui/PageHeader";
import { SkeletonRows } from "../../components/ui/Skeleton";
import { StatCard } from "../../components/ui/StatCard";
import { canAccess, screens } from "../../config/navigation";
import { useAuth } from "../../context/AuthContext";
import { useApi } from "../../hooks/useApi";
import { formatDay, formatNumber } from "../../utils/format";
import { NotificationsSummary } from "./NotificationsSummary";
import { n } from "../../utils/names";
import { departmentName } from "../../utils/doctors";

/** Home for admins and the other staff roles: today in the clinic at a glance. */
export function DashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi("/dashboard/summary", undefined, { every: 60000 });
  const today = data?.today;
  const can = (key) => canAccess(screens[key], user?.role);

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          can("registerPatient") ? (
            <Link className="w-full sm:w-auto" to="/patients/register">
              <Button asChild className="w-full" size="lg">
                <FiUserPlus aria-hidden="true" /> {t("navigation.registerPatient")}
              </Button>
            </Link>
          ) : null
        }
        description={formatDay(new Date(), { weekday: "long", day: "numeric", month: "long" })}
        title={t("dashboard.greeting", { name: n(user?.fullName) || "" })}
      />
      {error && !data ? <ErrorState description={error} onRetry={reload} /> : null}
      {loading && !data ? <SkeletonRows rows={6} /> : null}
      {today ? (
        <>
          <section aria-label={t("messageCenter.figures")} className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <StatCard detail={today.appointments ? t("dashboard.hero.seenDetail", { seen: today.seen, total: today.appointments }) : t("dashboard.hero.noAppointments")} icon={FiCalendar} label={t("reception.appointments")} value={formatNumber(today.appointments)} />
            <StatCard detail={t("dashboard.withDoctor", { count: today.inConsultation })} icon={FiUsers} label={t("dashboard.hero.waitingNow")} value={formatNumber(today.waiting)} />
            <StatCard detail={t("dashboard.newToday", { count: today.newPatients })} icon={FiUserPlus} label={t("navigation.patients")} value={formatNumber(today.patients)} />
            <StatCard detail={t("dashboard.lowStock", { count: today.lowStock })} icon={FiPackage} label={t("dashboard.toDispense")} value={formatNumber(today.pendingPrescriptions)} />
          </section>
          {today.emergencies ? (
            <p className="flex items-center gap-2 rounded-xl bg-danger-soft p-4 font-medium text-danger" role="status">
              <FiAlertTriangle aria-hidden="true" /> {t("dashboard.emergencies", { count: today.emergencies })}
            </p>
          ) : null}
          <QuickActions />
          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader
                action={
                  can("queue") ? (
                    <Link to="/appointments/queue">
                      <Button asChild size="sm" variant="secondary">
                        {t("reception.openQueue")}
                      </Button>
                    </Link>
                  ) : null
                }
                title={t("reception.queue")}
              />
              <CardContent>
                {data.liveQueue.length ? (
                  <ul className="divide-y divide-line">
                    {data.liveQueue.map((item) => (
                      <li key={item.token} className="flex items-center gap-3 py-3">
                        <span className="ui-stat w-20 shrink-0 font-bold text-primary">{item.token}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium text-fg">{n(item.name)}</span>
                          <span className="block text-sm text-fg-muted">{item.reason}</span>
                        </span>
                        <Badge tone={item.status === "Emergency" ? "danger" : item.status === "Priority" ? "warning" : "info"}>{t(`dashboard.queueStatus.${item.status.toLowerCase().replaceAll(" ", "_")}`, { defaultValue: item.status })}</Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState compact icon={FiUsers} title={t("reception.noQueue")} />
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader title={t("reception.doctors")} />
              <CardContent>
                {data.doctors.length ? (
                  <ul className="divide-y divide-line">
                    {data.doctors.map((doctor) => (
                      <li key={doctor.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                        <span>
                          <span className="block font-medium text-fg">{n(doctor.name)}</span>
                          <span className="block text-fg-muted">{[departmentName(doctor.department), doctor.room].filter(Boolean).join(" · ")}</span>
                        </span>
                        <Badge tone={doctor.worksToday ? "success" : "neutral"}>{doctor.worksToday ? t("checkIn.waitingCount", { count: doctor.waiting }) : t("reception.offToday")}</Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState compact title={t("dashboard.noDoctors")} />
                )}
              </CardContent>
            </Card>
          </div>
          <CareHighlights signals={data.clinicalSignals} />
          <div className="grid gap-6 xl:grid-cols-2">
            <NotificationsSummary items={data.recentNotifications} />
            <ActivityTimeline activities={data.recentActivities} />
          </div>
        </>
      ) : null}
    </div>
  );
}
