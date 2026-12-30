import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { FiAlertTriangle, FiBell, FiCalendar, FiCreditCard, FiFileText, FiHeart, FiPlus, FiStar } from "react-icons/fi";
import { GiPill } from "react-icons/gi";
import { Badge } from "../../components/ui/Badge";
import { ContactCard, MyQrCard, MyTokenCard } from "../../components/patients/MyCards";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { EmptyState, ErrorState } from "../../components/ui/EmptyState";
import { LoadingBlock } from "../../components/ui/Spinner";
import { getErrorMessage } from "../../components/ui/Toast";
import { InstallCard } from "../../components/install/InstallButton";
import { MedicineItem } from "../../components/care-plan/MedicineItem";
import { AdherenceSummary } from "../../components/care-plan/AdherenceSummary";
import { TodayDoses } from "../../components/care-plan/TodayDoses";
import { useAuth } from "../../context/AuthContext";
import { useFamily } from "../../context/FamilyContext";
import { api } from "../../services/api";
import { formatDateTime, relativeDay } from "../../utils/care-plan";
import { firstNameOf, n } from "../../utils/names";

const SHORTCUTS = [
  { to: "/my-health", icon: FiHeart, labelKey: "patientHome.myHealthLink" },
  { to: "/my-appointments", icon: FiCalendar, labelKey: "patientHome.myAppointmentsLink" },
  { to: "/my-record", icon: FiFileText, labelKey: "patientHome.myRecordLink" },
  { to: "/my-bills", icon: FiCreditCard, labelKey: "navigation.myBills" },
  { to: "/my-feedback", icon: FiStar, labelKey: "navigation.myFeedback" },
  { to: "/settings", icon: FiBell, labelKey: "patientHome.reminderSettingsLink" },
];

/** The earlier of the visit the doctor planned and the visit the patient booked. */
function earliestVisit(planned, booked) {
  const own = booked && { scheduledAt: `${booked.date}T${booked.startTime}:00+05:30`, reason: booked.reason, doctorName: booked.doctorName };
  if (!own || planned?.isOverdue) return planned || own;
  return planned && new Date(planned.scheduledAt) <= new Date(own.scheduledAt) ? planned : own;
}

/**
 * Patient home (the "/" page for patient accounts): next visit, today's
 * doses (with a "Taken" button), this week's record, current medicines and
 * personal details.
 */
export function PatientHomePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { viewingMember } = useFamily();
  const [state, setState] = useState({ loading: true, error: "", profile: null, plan: null, booked: null });

  const load = useCallback(async () => {
    setState((previous) => ({ ...previous, loading: true, error: "" }));
    try {
      const [profile, plan, visits] = await Promise.all([api.get("/me/profile"), api.get("/me/care-plan"), api.get("/me/appointments")]);
      setState({ loading: false, error: "", profile: profile.data.data, plan: plan.data.data, booked: visits.data.data.upcoming[0] || null });
    } catch (error) {
      setState({ loading: false, error: getErrorMessage(error), profile: null, plan: null, booked: null });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // After "Taken"/"Undo": refresh the weekly record without a loading flash.
  const refreshPlan = useCallback(async () => {
    try {
      const response = await api.get("/me/care-plan");
      setState((previous) => ({ ...previous, plan: response.data.data }));
    } catch {
      /* keep what is on screen */
    }
  }, []);

  const { profile, plan } = state;
  const firstName = firstNameOf(profile || user);
  const allergies = profile?.medicalFlags?.allergies?.filter(Boolean) || [];
  const nextVisit = earliestVisit(plan?.nextVisit, state.booked);

  const details = profile
    ? [
        [t("patientHome.patientId"), profile.patientId],
        [t("patientHome.phone"), profile.phone],
        [t("patientHome.bloodGroup"), profile.bloodGroup || "—"],
        [t("patientHome.village"), profile.address?.village || "—"],
        [t("patientHome.allergies"), allergies.length ? allergies.join(", ") : t("patientHome.none")],
      ]
    : [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="ui-heading">
          {viewingMember ? t("family.homeTitle", { name: n(viewingMember.displayName) }) : t("patientHome.greeting", { name: firstName })}
        </h1>
        <p className="mt-1 text-sm text-fg-secondary">{t("patientHome.intro")}</p>
      </header>

      <MyTokenCard />
      <InstallCard />

      {state.loading && !profile ? <LoadingBlock /> : null}
      {state.error ? <ErrorState description={state.error} onRetry={load} /> : null}

      {profile && plan ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="space-y-6">
            {/* Next visit */}
            <Card>
              <CardHeader title={t("patientHome.nextVisit")} />
              <CardContent>
                {nextVisit ? (
                  <div className="flex gap-4">
                    <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                      <FiCalendar size={22} />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-lg font-semibold text-fg">{formatDateTime(nextVisit.scheduledAt)}</p>
                        {!nextVisit.isOverdue ? <Badge tone="brand">{relativeDay(nextVisit.scheduledAt)}</Badge> : null}
                      </div>
                      {nextVisit.reason ? <p className="text-sm text-fg">{nextVisit.reason}</p> : null}
                      {nextVisit.notes ? <p className="text-sm text-fg-secondary">{nextVisit.notes}</p> : null}
                      {nextVisit.doctorName ? (
                        <p className="text-sm text-fg-muted">{t("patientHome.withDoctor", { name: n(nextVisit.doctorName) })}</p>
                      ) : null}
                      {nextVisit.isOverdue ? (
                        <p className="flex items-center gap-1.5 text-sm text-danger">
                          <FiAlertTriangle aria-hidden="true" size={14} />
                          {t("patientHome.visitOverdue")}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-fg-muted">{t("patientHome.noNextVisit")}</p>
                )}
                <Link className="mt-4 block sm:inline-block" to="/my-appointments?book=1">
                  <Button asChild className="w-full" size="lg" variant={nextVisit ? "secondary" : "primary"}>
                    <FiPlus aria-hidden="true" /> {t("navigation.bookAppointment")}
                  </Button>
                </Link>
              </CardContent>
            </Card>

            {/* Today's doses */}
            <Card>
              <CardHeader title={t("patientHome.todaysMedicines")} />
              <CardContent>
                <TodayDoses doses={plan.todayDoses} onChanged={refreshPlan} />
              </CardContent>
            </Card>

            {/* Current medicines */}
            <Card>
              <CardHeader title={t("patientHome.myMedicines")} />
              <CardContent>
                {plan.medications.active.length ? (
                  <ul className="space-y-2">
                    {plan.medications.active.map((medicine) => (
                      <MedicineItem key={medicine.id} medicine={medicine} />
                    ))}
                  </ul>
                ) : (
                  <EmptyState compact icon={GiPill} title={t("patientHome.noMedicines")} />
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6 self-start">
          <Card>
            <CardHeader title={t("patientHome.thisWeek")} />
            <CardContent>
              <AdherenceSummary adherence={plan.adherence} showAdvice />
            </CardContent>
          </Card>

          <MyQrCard profile={profile} />
          <ContactCard onSaved={(saved) => setState((previous) => ({ ...previous, profile: saved }))} profile={profile} />

          <Card>
            <CardHeader title={t("patientHome.myDetails")} />
            <CardContent>
              <dl className="space-y-3 text-sm">
                {details.map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 border-b border-line pb-2 last:border-0">
                    <dt className="text-fg-muted">{label}</dt>
                    <dd className="text-right font-medium text-fg">{value}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>

          <nav aria-label={t("patientHome.shortcuts")} className="space-y-3">
            {SHORTCUTS.map(({ to, icon: Icon, labelKey }) => (
              <Link key={to} className="flex min-h-11 items-center gap-3 rounded-xl border border-line bg-surface p-4 text-sm font-medium text-fg shadow-soft hover:bg-surface-hover" to={to}>
                <Icon aria-hidden="true" className="text-primary" size={18} />
                {t(labelKey)}
              </Link>
            ))}
          </nav>
          </div>
        </div>
      ) : null}
    </div>
  );
}
