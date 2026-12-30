import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiDownload, FiX } from "react-icons/fi";
import { useApi } from "../../hooks/useApi";
import { fileUrl } from "../../utils/app-releases";
import { androidAppVersion } from "../../utils/install";

/** Inside the Android app: tells people when a newer file is on the website. */
export function UpdateNotice() {
  const { t } = useTranslation();
  const [closed, setClosed] = useState(false);
  const { data } = useApi(androidAppVersion ? "/public/app-releases" : null);
  const newest = data?.android;
  if (closed || !newest || newest.versionCode <= androidAppVersion) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-primary-soft px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] text-sm text-fg" role="status">
      <span className="font-medium">{t("install.updateReady", { version: newest.version })}</span>
      <a className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary underline" href={fileUrl(newest)}>
        <FiDownload aria-hidden="true" /> {t("install.updateNow")}
      </a>
      <button aria-label={t("install.updateLater")} className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-fg-secondary hover:bg-surface-hover" onClick={() => setClosed(true)} type="button">
        <FiX aria-hidden="true" />
      </button>
    </div>
  );
}
