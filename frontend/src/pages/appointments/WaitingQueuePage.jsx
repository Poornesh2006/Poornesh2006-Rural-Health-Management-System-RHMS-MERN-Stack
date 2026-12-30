import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiMaximize } from "react-icons/fi";
import { Button } from "../../components/ui/Button";
import { LogoMark } from "../../components/ui/Logo";
import { PageHeader } from "../../components/ui/PageHeader";
import { useApi } from "../../hooks/useApi";
import { usePageTitle } from "../../hooks/usePageTitle";
import { currentLocale } from "../../i18n";
import { createPublicDisplaySocket } from "../../services/socket";
import { n } from "../../utils/names";

const EVENTS = ["queue:updated", "queue:token-created", "queue:called", "queue:completed"];

/**
 * The waiting-room screen: large token numbers only, never names.
 * /display opens it full page for a TV; staff also see it inside the app.
 */
export function WaitingQueuePage({ publicMode = false }) {
  const { t } = useTranslation();
  const { data, error, reload } = useApi("/queue/public", undefined, { every: 15000 });
  const { data: site } = useApi("/public/clinic");
  const [clock, setClock] = useState(() => new Date());
  const socketRef = useRef(null);
  usePageTitle(publicMode ? t("queueStaff.liveTokenDisplay") : t("navigation.publicQueue"));

  // Live updates as tokens are called; the 15-second refresh covers a dropped connection.
  useEffect(() => {
    const socket = createPublicDisplaySocket();
    socketRef.current = socket;
    const refresh = () => reload({ quiet: true });
    EVENTS.forEach((event) => socket.on(event, refresh));
    return () => socket.close();
  }, [reload]);

  const departments = useMemo(() => [...new Set((data || []).map((item) => item.department))].sort().join("|"), [data]);
  useEffect(() => {
    departments.split("|").filter(Boolean).forEach((department) => socketRef.current?.emit("subscribe:department", department));
  }, [departments]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 10000);
    return () => window.clearInterval(timer);
  }, []);

  const queue = data || [];
  const called = queue.filter((item) => ["called", "in_consultation"].includes(item.status)).sort((a, b) => (a.status === "called" ? 0 : 1) - (b.status === "called" ? 0 : 1));
  const waiting = queue.filter((item) => item.status === "waiting");
  const screen = (
    <div className="grid flex-1 gap-4 lg:grid-cols-[2fr_1fr] lg:gap-6">
      <section aria-live="polite" className="rounded-xl border border-line bg-surface p-4 sm:p-6">
        <h2 className="text-lg font-semibold text-fg-secondary sm:text-2xl">{t("queueStaff.nowServing")}</h2>
        {called.length ? (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {called.map((item) => (
              <li key={item._id} className={`rounded-xl p-5 text-center ${item.status === "called" ? "bg-primary text-fg-inverse" : "bg-surface-muted text-fg"}`}>
                <p className="ui-stat font-bold leading-none" style={{ fontSize: "clamp(2.75rem, 6vw, 7rem)" }}>
                  {item.displayToken}
                </p>
                <p className="mt-3 text-lg font-semibold sm:text-2xl">{n(item.doctorName) || item.department}</p>
                <p className="text-base sm:text-lg">{item.status === "called" ? t("queueStaff.pleaseGoIn") : t("queueStaff.withDoctor")}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-lg text-fg-muted">{error || t("queueStaff.noneCalled")}</p>
        )}
      </section>
      <section className="rounded-xl border border-line bg-surface p-4 sm:p-6">
        <h2 className="text-lg font-semibold text-fg-secondary sm:text-2xl">{t("queueStaff.comingNext")}</h2>
        {waiting.length ? (
          <ol className="mt-4 divide-y divide-line">
            {waiting.slice(0, 8).map((item) => (
              <li key={item._id} className="flex items-baseline justify-between gap-3 py-3">
                <span className="ui-stat text-2xl font-bold text-fg sm:text-4xl">{item.displayToken}</span>
                <span className="text-right text-sm text-fg-muted sm:text-lg">{n(item.doctorName) || item.department}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-6 text-lg text-fg-muted">{t("queueStaff.noneWaiting")}</p>
        )}
        {waiting.length > 8 ? <p className="mt-3 text-fg-muted">{t("queueStaff.moreWaiting", { count: waiting.length - 8 })}</p> : null}
      </section>
    </div>
  );

  if (!publicMode) {
    return (
      <div className="space-y-6">
        <PageHeader
          actions={
            <a href="/display" rel="noreferrer" target="_blank">
              <Button asChild size="lg">
                <FiMaximize aria-hidden="true" /> {t("queueStaff.openScreen")}
              </Button>
            </a>
          }
          description={t("queueStaff.screenHint")}
          title={t("queueStaff.waitingHallDisplay")}
        />
        {screen}
      </div>
    );
  }

  return (
    <div className="safe-x safe-top safe-bottom flex min-h-screen flex-col gap-4 bg-canvas py-4 sm:gap-6">
      <header className="flex items-center gap-4">
        <LogoMark size={48} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold text-fg sm:text-3xl">{site?.clinic?.name || t("queueStaff.liveTokenDisplay")}</h1>
          <p className="text-sm text-fg-secondary sm:text-lg">{t("queueStaff.watchToken")}</p>
        </div>
        <p className="ui-stat text-xl font-semibold text-fg sm:text-4xl">{clock.toLocaleTimeString(currentLocale(), { hour: "numeric", minute: "2-digit" })}</p>
        <button aria-label={t("queueStaff.fullScreen")} className="hidden h-11 w-11 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-hover sm:inline-flex" onClick={() => document.documentElement.requestFullscreen?.()} type="button">
          <FiMaximize size={20} />
        </button>
      </header>
      {screen}
    </div>
  );
}
