import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Outlet, useLocation } from "react-router-dom";
import { Header } from "../components/nav/Header";
import { OfflineNotice } from "../components/nav/OfflineNotice";
import { MobileTabBar } from "../components/nav/MobileTabBar";
import { Sidebar } from "../components/nav/Sidebar";
import { SkeletonRows } from "../components/ui/Skeleton";
import { findScreenByPath } from "../config/navigation";
import { usePageTitle } from "../hooks/usePageTitle";
import { useAuth } from "../context/AuthContext";
import { useAccountLanguageSync } from "../hooks/useLanguage";
import { DisplaySettingsProvider, SIDEBAR_CACHE_KEY, useAccountDisplaySync } from "../hooks/useDisplaySettings";
import { FamilyProvider, useFamily } from "../context/FamilyContext";
import { ViewingBanner } from "../components/family/FamilySwitcher";

// The welcome animation (and its animation library) is only downloaded when it plays.
const PostLoginIntro = lazy(() => import("../components/intro/PostLoginIntro").then((module) => ({ default: module.PostLoginIntro })));

/**
 * The page area. Family accounts: when the patient switches family member,
 * the key changes so the page reloads that person's data from scratch.
 */
function PageOutlet() {
  const { viewingKey } = useFamily();
  // Re-mount the page when the language changes, so every text on it
  // (including labels built outside React hooks) is read again.
  const { i18n: { language } } = useTranslation();
  return (
    <>
      <ViewingBanner />
      <Suspense fallback={<SkeletonRows rows={6} />}>
        <Outlet key={`${viewingKey}:${language}`} />
      </Suspense>
    </>
  );
}

/*
 * Layout for every signed-in screen:
 *
 *   ┌─────────┬──────────────────────────────┐
 *   │ Sidebar │ Top bar (search, bell, user) │
 *   │         ├──────────────────────────────┤
 *   │         │ Page content (max 1400px)    │
 *   └─────────┴──────────────────────────────┘
 *   Phones: sidebar becomes a drawer + bottom tab bar.
 */

// Short, skippable welcome after sign-in (was 5s; now ~2s).
const WELCOME_DURATION_MS = 2200;
const WELCOME_STEP_MS = 500;

export function AppShell() {
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  useAccountLanguageSync(); // use the language saved on the account
  const screen = findScreenByPath(location.pathname);
  usePageTitle(screen ? t(screen.labelKey) : "");
  const display = useAccountDisplaySync(); // theme, motion, welcome, sidebar saved on the account
  const [isCompact, setIsCompact] = useState(() => window.localStorage.getItem(SIDEBAR_CACHE_KEY) === "true");
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [showWelcome, setShowWelcome] = useState(() => window.sessionStorage.getItem("rhms-show-welcome") === "true");
  const [messageIndex, setMessageIndex] = useState(0);
  const duration = reduceMotion ? 900 : WELCOME_DURATION_MS;

  const welcomeMessages = useMemo(
    () => [t("intro.loading1"), t("intro.loading2"), t("intro.loading3"), t("intro.loading4")],
    [t],
  );

  // Use the account's sidebar size once it has loaded.
  const savedCompact = display.settings?.sidebarCompact;
  useEffect(() => {
    if (savedCompact !== undefined) setIsCompact(savedCompact);
  }, [savedCompact]);

  useEffect(() => {
    document.documentElement.dataset.lang = i18n.language;
    document.documentElement.lang = i18n.language === "ta" ? "ta" : "en";
  }, [i18n.language]);

  // Close the phone drawer and jump to the top whenever the page changes.
  useEffect(() => {
    setIsMobileOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // Lock background scroll while the phone drawer is open; Esc closes it.
  useEffect(() => {
    if (!isMobileOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => event.key === "Escape" && setIsMobileOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [isMobileOpen]);

  useEffect(() => {
    if (!showWelcome) return undefined;
    const interval = window.setInterval(() => {
      setMessageIndex((current) => (current < welcomeMessages.length - 1 ? current + 1 : current));
    }, reduceMotion ? duration : WELCOME_STEP_MS);
    const timeout = window.setTimeout(() => {
      setShowWelcome(false);
      window.sessionStorage.removeItem("rhms-show-welcome");
      setMessageIndex(0);
    }, duration);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [duration, reduceMotion, showWelcome, welcomeMessages.length]);

  useEffect(() => {
    function handleReplayWelcome() {
      setMessageIndex(0);
      setShowWelcome(true);
      window.sessionStorage.setItem("rhms-show-welcome", "true");
    }
    window.addEventListener("rhms-replay-welcome", handleReplayWelcome);
    return () => window.removeEventListener("rhms-replay-welcome", handleReplayWelcome);
  }, []);

  const greeting = useMemo(() => {
    return t("intro.greeting", { name: user?.fullName?.replace(/^(Dr|[A-Z])\.\s*/, "").split(" ")[0] || "" });
  }, [t, user?.fullName]);

  const facilityName = user?.tenant?.facilityName || user?.primaryFacility?.name || "";

  return (
    <DisplaySettingsProvider value={display}>
    <FamilyProvider>
      <div className="min-h-screen bg-canvas md:flex">
        <a
          className="sr-only-focusable fixed left-3 top-3 z-[70] rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-fg-inverse"
          href="#main-content"
        >
          {t("navigation.skipToContent")}
        </a>

        {isMobileOpen ? (
          <div aria-hidden="true" className="fixed inset-0 z-30 bg-slate-950/50 md:hidden" onClick={() => setIsMobileOpen(false)} />
        ) : null}

        <Sidebar
          isCompact={isCompact}
          isMobileOpen={isMobileOpen}
          onCloseMobile={() => setIsMobileOpen(false)}
          onToggleCompact={() => {
            const next = !isCompact;
            setIsCompact(next);
            display.save({ sidebarCompact: next });
          }}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <OfflineNotice />
          <Header onOpenMobileNav={() => setIsMobileOpen(true)} />
          <main
            aria-hidden={showWelcome || undefined}
            className={`mx-auto w-full max-w-[1400px] flex-1 px-4 pb-24 pt-5 sm:px-6 md:pb-10 lg:px-8 lg:pt-6 ${showWelcome ? "invisible" : ""}`}
            id="main-content"
            tabIndex={-1}
          >
            <PageOutlet />
          </main>
          <footer className="hidden border-t border-line px-6 py-3 text-xs text-fg-muted md:block lg:px-8">{t("footer.line1")}</footer>
        </div>

        <MobileTabBar onOpenMenu={() => setIsMobileOpen(true)} />

        <Suspense fallback={null}>
          {showWelcome ? (
            <PostLoginIntro
              duration={duration}
              facilityName={facilityName}
              greeting={greeting}
              onSkip={() => {
                setShowWelcome(false);
                window.sessionStorage.removeItem("rhms-show-welcome");
                setMessageIndex(0);
              }}
              showSuccess={messageIndex >= welcomeMessages.length - 1}
              statusMessage={welcomeMessages[messageIndex]}
              userRole={user?.role || "Staff"}
            />
          ) : null}
        </Suspense>
      </div>
    </FamilyProvider>
    </DisplaySettingsProvider>
  );
}
