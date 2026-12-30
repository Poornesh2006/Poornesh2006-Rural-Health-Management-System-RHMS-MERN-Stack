import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiDownload } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import { cn } from "../../lib/cn";
import { detectDevice, promptInstall, useInstall } from "../../utils/install";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Dialog } from "../ui/Dialog";
import { LogoMark } from "../ui/Logo";
import { InstallSteps } from "./InstallSteps";

/** One tap where the browser allows it, pictures for iPhone and iPad, the download page elsewhere. */
export function useInstallAction() {
  const navigate = useNavigate();
  const { canPrompt } = useInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const { t } = useTranslation();

  function start() {
    if (canPrompt) promptInstall();
    else if (["iphone", "ipad"].includes(detectDevice())) setGuideOpen(true);
    else navigate("/download");
  }
  const guide = (
    <Dialog description={t("install.iphoneHint")} onClose={() => setGuideOpen(false)} open={guideOpen} title={t("install.button")}>
      <InstallSteps kind="iphone" />
    </Dialog>
  );
  return { start, guide };
}

/** For page headers: an icon on phones, with words when there is room. Gone once installed. */
export function InstallButton({ className, wordsFrom = "lg" }) {
  const { t } = useTranslation();
  const { installed } = useInstall();
  const { start, guide } = useInstallAction();
  if (installed) return null;
  const words = wordsFrom === "sm" ? "hidden sm:inline" : "hidden lg:inline";
  return (
    <>
      <Button aria-label={t("install.button")} className={cn("h-10 px-2.5 text-primary lg:px-4", className)} onClick={start} size="md" title={t("install.button")} variant="secondary">
        <FiDownload aria-hidden="true" size={18} />
        <span className={words}>{t("install.button")}</span>
      </Button>
      {guide}
    </>
  );
}

/** For the patient's home page and, with `always`, the public home page. */
export function InstallCard({ always = false }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { installed } = useInstall();
  const { start, guide } = useInstallAction();
  if (installed && !always) return null;
  return (
    <Card as="section" aria-label={t("install.button")} className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <LogoMark size={48} />
        <div className="min-w-0">
          <h2 className="font-semibold text-fg">{t("install.cardTitle")}</h2>
          <p className="text-sm text-fg-secondary">{t("install.cardHint")}</p>
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        {installed ? null : (
          <Button onClick={start} size="lg">
            <FiDownload aria-hidden="true" /> {t("install.button")}
          </Button>
        )}
        <Button onClick={() => navigate("/download")} size="lg" variant="ghost">
          {t("install.moreWays")}
        </Button>
      </div>
      {guide}
    </Card>
  );
}
