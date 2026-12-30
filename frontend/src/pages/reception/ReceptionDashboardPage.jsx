import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { FiCalendar, FiCamera, FiClock, FiCreditCard, FiPhone, FiUserPlus, FiUsers } from "react-icons/fi";
import { BILL_TONES } from "../../components/billing/BillDetails";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { EmptyState, ErrorState } from "../../components/ui/EmptyState";
import { PageHeader } from "../../components/ui/PageHeader";
import { SkeletonRows } from "../../components/ui/Skeleton";
import { StatCard } from "../../components/ui/StatCard";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useApi } from "../../hooks/useApi";
import { codeLabel } from "../../i18n";
import { api } from "../../services/api";
import { formatDay, formatRupees } from "../../utils/format";
import { clock } from "../../utils/time-slots";
import { n } from "../../utils/names";
import { departmentName } from "../../utils/doctors";

/** The receptionist's home: who is due, who is waiting, and money still owed. */
export function ReceptionDashboardPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { data, loading, error, reload } = useApi("/dashboard/reception", undefined, { every: 20000 });
  const [busy, setBusy] = useState("");

  async function checkIn(item) {
    setBusy(item.id);
    try {
      const response = await api.post(`/appointments/${item.id}/check-in`, {});
      const entry = response.data.data.queueEntry || response.data.data;
      toast.success(t("reception.tokenGiven", { token: entry.displayToken, name: n(item.patientName) }));
      await reload({ quiet: true });
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setBusy("");
    }
  }

  const figures = data?.figures;
  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <>
            <Link className="w-full sm:w-auto" to="/check-in">
              <Button asChild className="w-full" size="lg">
                <FiCamera aria-hidden="true" /> {t("checkIn.title")}
              </Button>
            </Link>
            <Link className="w-full sm:w-auto" to="/patients/register">
              <Button asChild className="w-full" size="lg" variant="secondary">
                <FiUserPlus aria-hidden="true" /> {t("checkIn.newPatient")}
              </Button>
            </Link>
          </>
        }
        description={formatDay(new Date(), { weekday: "long", day: "numeric", month: "long" })}
        title={t("reception.title")}
      />
      {error && !data ? <ErrorState description={error} onRetry={reload} /> : null}
      {loading && !data ? <SkeletonRows rows={6} /> : null}
      {data ? (
        <>
          <section aria-label={t("messageCenter.figures")} className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <StatCard detail={t("reception.toArrive", { count: figures.toArrive })} icon={FiCalendar} label={t("reception.appointments")} value={figures.appointments} />
            <StatCard icon={FiUsers} label={t("reception.waiting")} value={figures.waiting} />
            <StatCard icon={FiClock} label={t("reception.averageWait")} value={figures.averageWait == null ? "—" : t("reception.minutes", { count: figures.averageWait })} />
            <StatCard detail={t("billing.paymentsCount", { count: data.billing.paymentsToday })} icon={FiCreditCard} label={t("billing.today")} value={formatRupees(data.billing.today)} />
          </section>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader title={t("reception.arrivals")} />
              <CardContent>
                {data.arrivals.length ? (
                  <ul className="divide-y divide-line">
                    {data.arrivals.map((item) => (
                      <li key={item.id} className="flex flex-wrap items-center gap-3 py-3">
                        <span className="w-20 shrink-0 font-semibold tabular-nums text-fg">{clock(item.startTime)}</span>
                        <span className="min-w-0 flex-1 basis-40">
                          <Link className="font-medium text-fg hover:text-primary hover:underline" to={`/patients/${item.patientId}`}>
                            {n(item.patientName)}
                          </Link>
                          <span className="block text-sm text-fg-muted">{n(item.doctorName)}</span>
                        </span>
                        <a aria-label={t("reception.call", { name: n(item.patientName) })} className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-primary hover:bg-surface-hover" href={`tel:${item.phone}`}>
                          <FiPhone aria-hidden="true" />
                        </a>
                        <Button loading={busy === item.id} onClick={() => checkIn(item)} size="sm">
                          {t("checkIn.checkIn")}
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState compact description={t("reception.noArrivalsHint")} icon={FiCalendar} title={t("reception.noArrivals")} />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader
                action={
                  <Link to="/appointments/queue">
                    <Button asChild size="sm" variant="secondary">
                      {t("reception.openQueue")}
                    </Button>
                  </Link>
                }
                title={t("reception.queue")}
              />
              <CardContent>
                {data.queue.length ? (
                  <ul className="divide-y divide-line">
                    {data.queue.map((item) => (
                      <li key={item.id} className="flex flex-wrap items-center gap-3 py-3">
                        <span className="w-20 shrink-0 font-bold tabular-nums text-primary">{item.token}</span>
                        <span className="min-w-0 flex-1 basis-40">
                          <span className="font-medium text-fg">{n(item.patientName)}</span>
                          <span className="block text-sm text-fg-muted">{n(item.doctorName)}</span>
                        </span>
                        {item.priority !== "normal" ? <Badge tone={item.priority === "emergency" ? "danger" : "warning"}>{codeLabel(item.priority)}</Badge> : null}
                        <Badge tone="info">{codeLabel(item.status)}</Badge>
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
                <ul className="divide-y divide-line">
                  {data.doctors.map((doctor) => (
                    <li key={doctor.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <span>
                        <span className="font-medium text-fg">{n(doctor.name)}</span>
                        <span className="block text-fg-muted">{[departmentName(doctor.department), doctor.room].filter(Boolean).join(" · ")}</span>
                      </span>
                      <Badge tone={doctor.worksToday ? "success" : "neutral"}>{doctor.worksToday ? t("checkIn.waitingCount", { count: doctor.waiting }) : t("reception.offToday")}</Badge>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader
                action={
                  <Link to="/billing">
                    <Button asChild size="sm" variant="secondary">
                      {t("billing.title")}
                    </Button>
                  </Link>
                }
                description={`${t("billing.stillDue")}: ${formatRupees(data.billing.due)}`}
                title={t("reception.unpaid")}
              />
              <CardContent>
                {data.billing.bills.length ? (
                  <ul className="divide-y divide-line">
                    {data.billing.bills.map((bill) => (
                      <li key={bill.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                        <span>
                          <span className="font-medium text-fg">{n(bill.patientName)}</span>
                          <span className="block text-fg-muted">{bill.invoiceNumber}</span>
                        </span>
                        <span className="flex min-w-0 items-center gap-3">
                          <span className="font-semibold tabular-nums text-fg">{formatRupees(bill.due)}</span>
                          <Badge tone={BILL_TONES[bill.status]}>{t(`bills.status.${bill.status}`)}</Badge>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState compact icon={FiCreditCard} title={t("reception.noUnpaid")} />
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
