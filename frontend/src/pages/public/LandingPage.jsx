import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  FiActivity,
  FiArrowRight,
  FiBell,
  FiCalendar,
  FiCheck,
  FiDroplet,
  FiFileText,
  FiHeart,
  FiMapPin,
  FiPackage,
  FiPhoneCall,
  FiPlusCircle,
  FiShield,
  FiSmile,
  FiUser,
  FiUsers,
} from "react-icons/fi";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ErrorState } from "../../components/ui/EmptyState";
import { LogoMark } from "../../components/ui/Logo";
import { Skeleton } from "../../components/ui/Skeleton";
import { useAuth } from "../../context/AuthContext";
import { useApi } from "../../hooks/useApi";
import { ContactList, PublicLayout } from "../../layouts/PublicLayout";

const SERVICE_ICONS = [
  [/antenatal|obstet|gyn/i, FiHeart],
  [/immun|vaccin/i, FiShield],
  [/lab/i, FiDroplet],
  [/pharm/i, FiPackage],
  [/dent/i, FiSmile],
  [/paed|child/i, FiUsers],
  [/outpatient|general/i, FiActivity],
];
const iconFor = (name) => SERVICE_ICONS.find(([pattern]) => pattern.test(name))?.[1] || FiPlusCircle;
/** "Obstetrics & Gynaecology" → "obstetrics_gynaecology" (key of its translation). */
const slug = (name) => name.toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, "");

const BOOK_PATH = "/my-appointments?book=1";

/** The clinic's public home page. Everything about the clinic comes from the database. */
export function LandingPage() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const { data, loading, error, reload } = useApi("/public/clinic");
  const clinic = data?.clinic;
  const label = (name) => t(`departmentNames.${slug(name)}`, { defaultValue: name });
  // Services and departments overlap ("Laboratory"); show each name once.
  const services = [...new Map([...(clinic?.services || []), ...(clinic?.departments || [])].map((name) => [label(name), name])).entries()];
  const bookTo = isAuthenticated ? BOOK_PATH : "/signup";
  const bookState = isAuthenticated ? undefined : { from: BOOK_PATH };
  const hasMap = Number.isFinite(clinic?.latitude) && Number.isFinite(clinic?.longitude);

  return (
    <PublicLayout clinic={clinic}>
      {/* Hero */}
      <section className="border-b border-line bg-gradient-to-b from-[var(--color-primary-soft)] to-[var(--color-bg)]">
        <div className="safe-x mx-auto grid max-w-6xl items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.15fr_1fr] lg:py-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-sm font-medium text-primary">
              <FiMapPin aria-hidden="true" size={14} />
              {clinic?.name || t("site.clinic")}
            </p>
            <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight text-fg sm:text-4xl lg:text-5xl">{t("site.headline")}</h1>
            <p className="mt-4 max-w-xl text-base text-fg-secondary sm:text-lg">{t("site.intro")}</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link state={bookState} to={bookTo}>
                <Button asChild className="h-12 w-full px-6 sm:w-auto" size="lg">
                  <FiCalendar aria-hidden="true" /> {t("site.book")}
                </Button>
              </Link>
              {clinic?.contactPhone ? (
                <a href={`tel:${clinic.contactPhone.replace(/\s/g, "")}`}>
                  <Button asChild className="h-12 w-full px-6 sm:w-auto" size="lg" variant="secondary">
                    <FiPhoneCall aria-hidden="true" /> {clinic.contactPhone}
                  </Button>
                </a>
              ) : null}
            </div>
            <p className="mt-5 text-sm text-fg-secondary">
              {t("site.emergency")}{" "}
              <a className="font-bold text-danger underline" href="tel:108">
                108
              </a>
            </p>
          </div>

          <Card as="div" className="p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <LogoMark size={48} />
              <h2 className="text-lg font-semibold text-fg">{t("site.appTitle")}</h2>
            </div>
            <ul className="mt-5 space-y-4">
              {[
                [FiBell, "reminders"],
                [FiFileText, "records"],
                [FiUsers, "family"],
                [FiHeart, "health"],
              ].map(([Icon, key]) => (
                <li key={key} className="flex gap-3">
                  <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <Icon size={18} />
                  </span>
                  <div>
                    <p className="font-semibold text-fg">{t(`site.app.${key}`)}</p>
                    <p className="text-sm text-fg-secondary">{t(`site.app.${key}Hint`)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </section>

      {error ? (
        <div className="safe-x mx-auto max-w-6xl py-10">
          <ErrorState description={error} onRetry={reload} title={t("site.loadFailed")} />
        </div>
      ) : null}

      <Section id="services" subtitle={t("site.servicesHint")} title={t("site.services")}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {loading && !clinic ? Array.from({ length: 8 }, (_, index) => <Skeleton key={index} className="h-28" />) : null}
          {services.map(([name, original]) => {
            const Icon = iconFor(original);
            return (
              <li key={original} className="rounded-xl border border-line bg-surface p-4 shadow-soft sm:p-5">
                <Icon aria-hidden="true" className="text-primary" size={24} />
                <p className="mt-3 break-words font-semibold text-fg">{name}</p>
              </li>
            );
          })}
        </ul>
      </Section>

      {loading || data?.doctors?.length ? (
        <Section id="doctors" subtitle={t("site.doctorsHint")} title={t("site.doctors")} tinted>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {loading && !clinic ? Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-56" />) : null}
            {(data?.doctors || []).map((doctor) => (
              <li key={doctor.name} className="flex flex-col rounded-xl border border-line bg-surface p-5 shadow-soft">
                <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <FiUser size={22} />
                </span>
                <h3 className="mt-3 font-semibold text-fg">{doctor.name}</h3>
                <p className="text-sm font-medium text-primary">{label(doctor.department)}</p>
                {doctor.qualification ? <p className="mt-1 text-sm text-fg-secondary">{doctor.qualification}</p> : null}
                {doctor.experienceYears ? <p className="text-sm text-fg-secondary">{t("site.years", { count: doctor.experienceYears })}</p> : null}
                {doctor.workingDays?.length ? (
                  <p className="mt-auto pt-3 text-sm text-fg-muted">
                    {doctor.workingDays.map((day) => t(`weekdays.${day}`)).join(", ")}
                    <br />
                    {doctor.hours}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section id="how" title={t("site.how")}>
        <ol className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((step) => (
            <li key={step} className="rounded-xl border border-line bg-surface p-5 shadow-soft">
              <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-primary font-bold text-fg-inverse">
                {step}
              </span>
              <h3 className="mt-3 font-semibold text-fg">{t(`site.step${step}`)}</h3>
              <p className="mt-1 text-sm text-fg-secondary">{t(`site.step${step}Hint`)}</p>
            </li>
          ))}
        </ol>
        <Link className="mt-6 inline-block w-full sm:w-auto" state={bookState} to={bookTo}>
          <Button asChild className="w-full sm:w-auto" size="lg">
            {t("site.book")} <FiArrowRight aria-hidden="true" />
          </Button>
        </Link>
      </Section>

      {clinic ? (
        <Section id="contact" title={t("site.contact")} tinted>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card as="div">
              <ContactList clinic={clinic} large />
              <p className="mt-4 flex items-start gap-2 text-sm text-fg-secondary">
                <FiCheck aria-hidden="true" className="mt-0.5 shrink-0 text-success" /> {t("site.contactNote")}
              </p>
              {hasMap ? (
                <a className="mt-4 inline-block w-full sm:w-auto" href={`https://www.google.com/maps/dir/?api=1&destination=${clinic.latitude},${clinic.longitude}`} rel="noreferrer" target="_blank">
                  <Button asChild className="w-full" size="lg" variant="secondary">
                    <FiMapPin aria-hidden="true" /> {t("site.directions")}
                  </Button>
                </a>
              ) : null}
            </Card>
            {hasMap ? (
              <ClinicMap clinic={clinic} />
            ) : null}
          </div>
        </Section>
      ) : null}
    </PublicLayout>
  );
}

/** The map comes from another website and is heavy, so it loads only when asked for. */
function ClinicMap({ clinic }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const frame = "h-72 w-full rounded-xl border border-line lg:h-full lg:min-h-80";
  if (!open) {
    return (
      <button className={`${frame} flex flex-col items-center justify-center gap-3 bg-surface text-fg-secondary transition-colors hover:border-primary hover:text-primary`} onClick={() => setOpen(true)} type="button">
        <FiMapPin aria-hidden="true" size={32} />
        <span className="font-semibold">{t("site.showMap")}</span>
      </button>
    );
  }
  return (
    <iframe
      className={frame}
      referrerPolicy="no-referrer"
      src={`https://www.openstreetmap.org/export/embed.html?bbox=${clinic.longitude - 0.012}%2C${clinic.latitude - 0.008}%2C${clinic.longitude + 0.012}%2C${clinic.latitude + 0.008}&layer=mapnik&marker=${clinic.latitude}%2C${clinic.longitude}`}
      title={t("site.map", { name: clinic.name })}
    />
  );
}

function Section({ id, title, subtitle, tinted = false, children }) {
  return (
    <section className={`scroll-mt-16 ${tinted ? "border-y border-line bg-surface-muted" : ""}`} id={id}>
      <div className="safe-x mx-auto max-w-6xl py-12 sm:py-16">
        <h2 className="text-2xl font-bold tracking-tight text-fg sm:text-3xl">{title}</h2>
        {subtitle ? <p className="mt-2 max-w-2xl text-fg-secondary">{subtitle}</p> : null}
        <div className="mt-6">{children}</div>
      </div>
    </section>
  );
}
