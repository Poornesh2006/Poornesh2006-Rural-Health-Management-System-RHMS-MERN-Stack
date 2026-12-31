import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, useLocation } from "react-router-dom";
import { FiClock, FiMail, FiMapPin, FiPhone } from "react-icons/fi";
import { InstallButton } from "../components/install/InstallButton";
import { LanguageSwitcher } from "../components/nav/LanguageSwitcher";
import { Button } from "../components/ui/Button";
import { LogoMark } from "../components/ui/Logo";
import { ThemeToggle } from "../components/ui/ThemeToggle";
import { useAuth } from "../context/AuthContext";
import { usePageTitle } from "../hooks/usePageTitle";

const footerLink = "inline-flex min-h-11 items-center text-sm text-fg-secondary hover:text-primary hover:underline";

/** Header and footer for the pages anyone can open: home, about, privacy, terms. */
export function PublicLayout({ title, clinic, children }) {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  usePageTitle(title);

  useEffect(() => {
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView({ behavior: "smooth" });
    else window.scrollTo(0, 0);
  }, [location.hash, location.pathname]);

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <a className="sr-only-focusable fixed left-3 top-3 z-[70] rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-fg-inverse" href="#main-content">
        {t("navigation.skipToContent")}
      </a>
      <header className="safe-top sticky top-0 z-20 border-b border-line bg-surface">
        <div className="safe-x mx-auto flex h-16 max-w-[90rem] items-center gap-2">
          <Link className="flex min-h-11 min-w-0 items-center gap-2" to="/">
            <LogoMark size={36} />
            <span className="hidden font-bold text-fg min-[400px]:max-sm:inline md:max-lg:inline">RHMS</span>
            <span className="hidden font-bold leading-tight text-fg lg:line-clamp-2">{clinic?.name || "RHMS"}</span>
          </Link>
          <nav aria-label={t("navigation.mainNavigation")} className="ml-2 hidden shrink-0 items-center whitespace-nowrap min-[1360px]:flex">
            {[
              ["/#services", "site.services"],
              ["/#doctors", "site.doctors"],
              ["/#contact", "site.contact"],
            ].map(([to, label]) => (
              <Link key={to} className="inline-flex min-h-11 items-center rounded-lg px-2.5 text-sm font-medium text-fg-secondary hover:bg-surface-hover hover:text-fg" to={to}>
                {t(label)}
              </Link>
            ))}
            <NavLink className="inline-flex min-h-11 items-center rounded-lg px-2.5 text-sm font-medium text-fg-secondary hover:bg-surface-hover hover:text-fg" to="/about">
              {t("site.about")}
            </NavLink>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <LanguageSwitcher compact />
            <span className="hidden sm:block">
              <ThemeToggle />
            </span>
            {location.pathname === "/download" ? null : <InstallButton wordsFrom="sm" />}
            <Link to={isAuthenticated ? "/" : "/login"}>
              <Button asChild size="lg">
                {isAuthenticated ? t("site.openApp") : t("login.submit")}
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1" id="main-content">
        {children}
      </main>

      <footer className="safe-bottom border-t border-line bg-surface">
        <div className="safe-x mx-auto grid max-w-6xl gap-8 py-10 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="flex items-center gap-2 font-bold text-fg">
              <LogoMark size={28} /> {clinic?.name || "RHMS"}
            </p>
            <p className="mt-2 max-w-xs text-sm text-fg-secondary">{t("site.footerLine")}</p>
          </div>
          <nav aria-label={t("site.links")} className="grid grid-cols-2 gap-x-4">
            <Link className={footerLink} to="/about">{t("site.about")}</Link>
            <Link className={footerLink} to="/signup">{t("login.createAccount")}</Link>
            {/* A page of its own, outside the app, so a plain link. */}
            <a className={footerLink} href="/guide/how-to/">{t("site.guide")}</a>
            <Link className={footerLink} to="/download">{t("install.footerLink")}</Link>
            <Link className={footerLink} to="/privacy">{t("site.privacy")}</Link>
            <Link className={footerLink} to="/login">{t("login.submit")}</Link>
            <Link className={footerLink} to="/terms">{t("site.terms")}</Link>
            <Link className={footerLink} to="/display">{t("site.waitingScreen")}</Link>
          </nav>
          {clinic ? <ContactList clinic={clinic} /> : null}
        </div>
      </footer>
    </div>
  );
}

/** Phone, email, hours and address, as tappable links where that helps. */
export function ContactList({ clinic, large = false }) {
  const { t } = useTranslation();
  const row = `flex min-h-11 items-center gap-3 ${large ? "text-base" : "text-sm"} text-fg-secondary`;
  return (
    <address className="not-italic">
      {clinic.contactPhone ? (
        <a className={`${row} hover:text-primary`} href={`tel:${clinic.contactPhone.replace(/\s/g, "")}`}>
          <FiPhone aria-hidden="true" className="shrink-0 text-primary" /> <span className="sr-only">{t("site.phone")}: </span>
          {clinic.contactPhone}
        </a>
      ) : null}
      {clinic.contactEmail ? (
        <a className={`${row} break-all hover:text-primary`} href={`mailto:${clinic.contactEmail}`}>
          <FiMail aria-hidden="true" className="shrink-0 text-primary" /> <span className="sr-only">{t("login.email")}: </span>
          {clinic.contactEmail}
        </a>
      ) : null}
      {clinic.workingHours ? (
        <p className={row}>
          <FiClock aria-hidden="true" className="shrink-0 text-primary" /> <span className="sr-only">{t("site.hours")}: </span>
          {clinic.workingHours}
        </p>
      ) : null}
      {clinic.address ? (
        <p className={row}>
          <FiMapPin aria-hidden="true" className="shrink-0 text-primary" /> <span className="sr-only">{t("site.address")}: </span>
          {clinic.address}
        </p>
      ) : null}
    </address>
  );
}
