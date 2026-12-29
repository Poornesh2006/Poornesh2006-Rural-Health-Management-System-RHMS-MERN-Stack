import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useRouteError } from "react-router-dom";
import { Button } from "./Button";
import { LogoMark } from "./Logo";

const RELOADED = "rhms-reloaded-at";

/**
 * Shown when a page crashes or can't be downloaded. After an update the old
 * page files are gone, so the first download problem reloads the app once.
 */
export function RouteError() {
  const { t } = useTranslation();
  const error = useRouteError();
  const isDownload = /dynamically imported|module script|Loading chunk|Failed to fetch/i.test(String(error?.message));

  useEffect(() => {
    if (!isDownload || !navigator.onLine) return;
    if (Date.now() - Number(window.sessionStorage.getItem(RELOADED) || 0) < 60000) return;
    window.sessionStorage.setItem(RELOADED, String(Date.now()));
    window.location.reload();
  }, [isDownload]);

  return (
    <main className="safe-x flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas text-center" role="alert">
      <LogoMark size={56} />
      <h1 className="ui-heading">{isDownload ? t("routeError.offlineTitle") : t("routeError.title")}</h1>
      <p className="max-w-sm text-fg-secondary">{isDownload ? t("routeError.offlineText") : t("routeError.text")}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={() => window.location.reload()} size="lg">
          {t("shared.tryAgain")}
        </Button>
        <a href="/">
          <Button asChild size="lg" variant="secondary">
            {t("navigation.home")}
          </Button>
        </a>
      </div>
    </main>
  );
}
