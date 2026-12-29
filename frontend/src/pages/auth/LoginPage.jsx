import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { FiAlertCircle, FiEye, FiEyeOff, FiLock, FiMail } from "react-icons/fi";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { LanguageSwitcher } from "../../components/nav/LanguageSwitcher";
import { ThemeToggle } from "../../components/ui/ThemeToggle";
import { useAuth } from "../../context/AuthContext";

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

/**
 * Sign-in screen: one centred card, two labelled fields, one obvious button.
 * Fields are checked before sending, and server errors are shown in plain words.
 */
export function LoginPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { login, loading, sessionExpired } = useAuth();
  const [formState, setFormState] = useState({ email: "", password: "", rememberMe: true });
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  function validate() {
    const errors = {};
    const email = formState.email.trim();
    // Staff use email; patients may also use their phone number or Patient ID.
    if (!email) errors.email = t("login.emailRequired");
    else if (email.includes("@") && !EMAIL_PATTERN.test(email)) errors.email = t("login.emailInvalid");
    if (!formState.password) errors.password = t("login.passwordRequired");
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    const errors = validate();
    setFieldErrors(errors);
    if (errors.email) return emailRef.current?.focus();
    if (errors.password) return passwordRef.current?.focus();

    try {
      await login({ ...formState, email: formState.email.trim() });
      navigate("/");
    } catch (error) {
      const status = error.response?.status;
      if (status === 401 || status === 400) setErrorMessage(t("login.invalidCredentials"));
      else if (status === 409 || status === 429) setErrorMessage(error.response?.data?.message);
      else if (!error.response) setErrorMessage("Can't reach the server. Check your connection and try again.");
      else setErrorMessage(error.response?.data?.message || t("login.signInFailed"));
    }
  }

  function update(field, value) {
    setFormState((current) => ({ ...current, [field]: value }));
    if (fieldErrors[field]) setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <div className="flex justify-end gap-2 p-4">
        <LanguageSwitcher compact />
        <ThemeToggle />
      </div>

      <main className="flex flex-1 items-start justify-center px-4 pb-12 sm:items-center">
        <div className="w-full max-w-sm">
          <div className="mb-6 text-center">
            <span aria-hidden="true" className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-lg font-bold text-fg-inverse">
              RH
            </span>
            <h1 className="mt-4 text-2xl font-bold text-fg">{t("login.title")}</h1>
            <p className="mt-1 text-sm text-fg-secondary">{t("login.description")}</p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-6 shadow-soft">
            {sessionExpired && !errorMessage ? (
              <div className="mb-4 rounded-lg bg-info-soft p-3 text-sm text-info" role="status">
                {t("login.sessionEnded")}
              </div>
            ) : null}
            {errorMessage ? (
              <div className="mb-4 flex gap-2 rounded-lg bg-danger-soft p-3 text-sm text-danger" role="alert">
                <FiAlertCircle aria-hidden="true" className="mt-0.5 shrink-0" size={16} />
                <span>{errorMessage}</span>
              </div>
            ) : null}

            <form className="space-y-4" noValidate onSubmit={handleSubmit}>
              <Input
                ref={emailRef}
                autoComplete="username"
                error={fieldErrors.email}
                icon={FiMail}
                label={t("account.loginIdentifier")}
                onChange={(event) => update("email", event.target.value)}
                placeholder={t("account.loginIdentifierPlaceholder")}
                required
                type="text"
                value={formState.email}
              />

              <Input
                ref={passwordRef}
                autoComplete="current-password"
                error={fieldErrors.password}
                icon={FiLock}
                label={t("login.password")}
                onChange={(event) => update("password", event.target.value)}
                placeholder={t("login.passwordPlaceholder")}
                required
                trailing={
                  <button
                    aria-label={showPassword ? t("login.hidePassword") : t("login.showPassword")}
                    aria-pressed={showPassword}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-hover hover:text-fg"
                    onClick={() => setShowPassword((current) => !current)}
                    type="button"
                  >
                    {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                  </button>
                }
                type={showPassword ? "text" : "password"}
                value={formState.password}
              />

              <label className="flex items-center gap-2 pt-1 text-sm text-fg-secondary">
                <input
                  checked={formState.rememberMe}
                  onChange={(event) => update("rememberMe", event.target.checked)}
                  type="checkbox"
                />
                {t("common.rememberMe")}
              </label>

              <Button className="w-full" loading={loading} size="lg" type="submit">
                {loading ? t("login.signingIn") : t("login.submit")}
              </Button>
            </form>
          </div>

          <p className="mt-4 text-center text-sm text-fg-muted">{t("login.forgotHelp")}</p>
          <p className="mt-8 text-center text-xs text-fg-muted">{t("login.tagline")}</p>
        </div>
      </main>
    </div>
  );
}
