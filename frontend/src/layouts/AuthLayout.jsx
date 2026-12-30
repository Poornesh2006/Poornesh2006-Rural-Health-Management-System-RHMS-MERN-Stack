import { useTranslation } from "react-i18next";
import { FiAlertCircle } from "react-icons/fi";
import { Link } from "react-router-dom";
import { LanguageSwitcher } from "../components/nav/LanguageSwitcher";
import { LogoMark } from "../components/ui/Logo";
import { ThemeToggle } from "../components/ui/ThemeToggle";
import { usePageTitle } from "../hooks/usePageTitle";

/** One centred card, used by sign in, sign up, reset password and message choices. */
export function AuthLayout({ title, description, error, footer, children }) {
  const { t } = useTranslation();
  usePageTitle(title);
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="safe-x flex items-center justify-between gap-2 py-3">
        <Link className="flex min-h-11 items-center gap-2 font-bold text-fg" to="/">
          <LogoMark size={32} />
          RHMS
        </Link>
        <div className="flex items-center gap-2">
          <LanguageSwitcher compact />
          <ThemeToggle />
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pb-12 pt-4 sm:items-center sm:pt-0" id="main-content">
        <div className="w-full max-w-md">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-bold text-fg">{title}</h1>
            {description ? <p className="mt-1 text-sm text-fg-secondary">{description}</p> : null}
          </div>
          <div className="rounded-xl border border-line bg-surface p-5 shadow-soft sm:p-6">
            {error ? (
              <div className="mb-4 flex gap-2 rounded-lg bg-danger-soft p-3 text-sm text-danger" role="alert">
                <FiAlertCircle aria-hidden="true" className="mt-0.5 shrink-0" size={16} />
                <span>{error}</span>
              </div>
            ) : null}
            {children}
          </div>
          {footer ? <div className="mt-5 text-center text-sm text-fg-secondary">{footer}</div> : null}
          <p className="mt-6 flex justify-center gap-4 text-sm text-fg-secondary">
            <Link className="inline-flex min-h-11 items-center hover:text-fg hover:underline" to="/privacy">
              {t("site.privacy")}
            </Link>
            <Link className="inline-flex min-h-11 items-center hover:text-fg hover:underline" to="/terms">
              {t("site.terms")}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

/** Link styled for the auth pages, at least 44px tall. */
export function AuthLink({ to, state, children }) {
  return (
    <Link className="inline-flex min-h-11 items-center font-semibold text-primary underline-offset-2 hover:underline" state={state} to={to}>
      {children}
    </Link>
  );
}
