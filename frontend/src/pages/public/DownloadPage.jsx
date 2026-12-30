import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiCheckCircle, FiChevronDown, FiDownload, FiMonitor, FiShield, FiSmartphone } from "react-icons/fi";
import { SiAndroid, SiApple } from "react-icons/si";
import { InstallSteps } from "../../components/install/InstallSteps";
import { PatientQrCode } from "../../components/patients/PatientQrCode";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ErrorState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import { useApi } from "../../hooks/useApi";
import { PublicLayout } from "../../layouts/PublicLayout";
import { fileUrl, formatFileSize, releaseNotes } from "../../utils/app-releases";
import { formatDay } from "../../utils/format";
import { detectDevice, promptInstall, useInstall } from "../../utils/install";

const WAY_OF = { iphone: "iphone", ipad: "iphone", android: "android", windows: "computer", mac: "computer", other: "computer" };
const ICONS = { iphone: SiApple, android: SiAndroid, computer: FiMonitor };

/** Every way to get the app; the visitor's own device comes first. */
export function DownloadPage() {
  const { t } = useTranslation();
  const { data } = useApi("/public/clinic");
  const releases = useApi("/public/app-releases");
  const { installed } = useInstall();
  const [device] = useState(detectDevice);
  const best = WAY_OF[device];
  const others = ["android", "iphone", "computer"].filter((way) => way !== best);

  return (
    <PublicLayout clinic={data?.clinic} title={t("install.pageTitle")}>
      <div className="safe-x mx-auto max-w-5xl py-10 sm:py-14">
        <h1 className="text-3xl font-bold tracking-tight text-fg sm:text-4xl">{t("install.pageTitle")}</h1>
        <p className="mt-3 max-w-2xl text-lg text-fg-secondary">{t("install.pageIntro")}</p>

        {installed ? (
          <p className="mt-6 flex items-center gap-2 rounded-xl bg-success-soft p-4 font-medium text-success" role="status">
            <FiCheckCircle aria-hidden="true" className="shrink-0" size={20} /> {t("install.alreadyInstalled")}
          </p>
        ) : null}
        {releases.error ? (
          <div className="mt-6">
            <ErrorState description={releases.error} onRetry={releases.reload} title={t("install.loadFailed")} />
          </div>
        ) : null}

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <Card as="section" aria-labelledby="best-way" className="border-primary p-5 sm:p-7" data-way={best}>
            <p className="text-sm font-semibold text-primary">{t("install.bestFor", { device: t(`install.devices.${device}`) })}</p>
            <WayTitle id="best-way" way={best} />
            <Way releases={releases} way={best} />
          </Card>

          <Card as="aside" className="flex flex-col items-center gap-3 text-center max-lg:hidden">
            <h2 className="font-semibold text-fg">{t("install.qrTitle")}</h2>
            <PatientQrCode label={t("install.qrLabel")} size={176} value={`${window.location.origin}/download`} />
            <p className="text-sm text-fg-secondary">{t("install.qrHint")}</p>
          </Card>
        </div>

        <h2 className="mt-10 text-xl font-semibold text-fg">{t("install.otherDevices")}</h2>
        <div className="mt-4 space-y-4">
          {others.map((way) => (
            <details key={way} className="group rounded-xl border border-line bg-surface shadow-soft" data-way={way}>
              <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-5 [&::-webkit-details-marker]:hidden">
                <WayTitle inline way={way} />
                <FiChevronDown aria-hidden="true" className="ml-auto shrink-0 text-fg-muted transition-transform group-open:rotate-180" size={20} />
              </summary>
              <div className="border-t border-line p-5 sm:p-7">
                <Way releases={releases} way={way} />
              </div>
            </details>
          ))}
        </div>

        <AppFacts releases={releases} />
      </div>
    </PublicLayout>
  );
}

function WayTitle({ way, id, inline = false }) {
  const { t } = useTranslation();
  const Icon = ICONS[way];
  return (
    <h2 className={`flex items-center gap-3 font-semibold text-fg ${inline ? "text-base" : "mt-2 text-xl sm:text-2xl"}`} id={id}>
      <Icon aria-hidden="true" className="shrink-0 text-primary" size={inline ? 20 : 26} /> {t(`install.ways.${way}`)}
    </h2>
  );
}

function Way({ way, releases }) {
  const { t } = useTranslation();
  const { canPrompt, installed } = useInstall();
  const here = WAY_OF[detectDevice()] === way;
  const oneTap = here && canPrompt;
  return (
    <div className="mt-4 space-y-6">
      {oneTap ? (
        <div>
          <Button className="w-full sm:w-auto" onClick={promptInstall} size="lg">
            <FiDownload aria-hidden="true" /> {t("install.thisDevice")}
          </Button>
          <p className="mt-2 text-sm text-fg-secondary">{t("install.thisDeviceHint")}</p>
        </div>
      ) : null}
      {oneTap || (here && installed) ? null : <InstallSteps kind={way} />}
      {way === "computer" ? <p className="text-sm text-fg-secondary">{t("install.computerNote")}</p> : null}
      {way === "iphone" ? <p className="text-sm text-fg-secondary">{t("install.iphoneNote")}</p> : null}
      {way === "android" ? <AndroidFile releases={releases} /> : null}
    </div>
  );
}

/** The app file, for people who prefer a download to the browser's install window. */
function AndroidFile({ releases }) {
  const { t } = useTranslation();
  const file = releases.data?.android;
  if (releases.loading && !file) return <Skeleton className="h-40" />;
  if (!fileUrl(file)) return null;
  return (
    <section className="border-t border-line pt-6">
      <h3 className="font-semibold text-fg">{t("install.apkTitle")}</h3>
      <p className="mt-1 text-sm text-fg-secondary">{t("install.apkHint")}</p>
      <a className="mt-4 inline-block w-full sm:w-auto" download href={fileUrl(file)}>
        <Button asChild className="w-full" size="lg" variant="secondary">
          <FiSmartphone aria-hidden="true" /> {t("install.apkButton")}
        </Button>
      </a>
      <p className="mt-2 text-sm text-fg-muted">{[t("install.version", { version: file.version }), formatFileSize(file.fileSizeBytes), formatDay(file.releasedAt)].filter(Boolean).join(" · ")}</p>
      <div className="mt-5">
        <InstallSteps kind="apk" />
      </div>
      <p className="mt-5 flex gap-3 rounded-xl bg-success-soft p-4 text-sm text-fg">
        <FiShield aria-hidden="true" className="mt-0.5 shrink-0 text-success" size={18} /> {t("install.apkSafe", { site: window.location.host })}
      </p>
    </section>
  );
}

function AppFacts({ releases }) {
  const { t } = useTranslation();
  const rows = ["web", "android"].map((platform) => [platform, releases.data?.[platform]]).filter(([, release]) => release);
  if (!rows.length) return null;
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold text-fg">{t("install.aboutVersions")}</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {rows.map(([platform, release]) => (
          <Card key={platform} as="div">
            <h3 className="font-semibold text-fg">{t(`install.platforms.${platform}`)}</h3>
            <dl className="mt-3 space-y-2 text-sm">
              {[
                [t("install.versionLabel"), release.version],
                [t("install.sizeLabel"), formatFileSize(release.fileSizeBytes)],
                [t("install.dateLabel"), formatDay(release.releasedAt)],
              ]
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4">
                    <dt className="text-fg-muted">{label}</dt>
                    <dd className="font-medium text-fg">{value}</dd>
                  </div>
                ))}
            </dl>
            {releaseNotes(release) ? <p className="mt-3 border-t border-line pt-3 text-sm text-fg-secondary">{releaseNotes(release)}</p> : null}
          </Card>
        ))}
      </div>
    </section>
  );
}
