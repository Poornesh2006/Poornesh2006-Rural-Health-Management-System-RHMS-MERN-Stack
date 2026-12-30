import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { FiMail } from "react-icons/fi";
import { CodeInput } from "../../components/auth/CodeInput";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { PasswordInput } from "../../components/ui/PasswordInput";
import { Tabs } from "../../components/ui/Tabs";
import { getErrorMessage } from "../../components/ui/Toast";
import { useAuth } from "../../context/AuthContext";
import { useApi } from "../../hooks/useApi";
import { AuthLayout, AuthLink } from "../../layouts/AuthLayout";
import { api } from "../../services/api";

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

/** Sign in with a password, or with a code sent to the phone or email on the account. */
export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const { login, loginWithCode, loading, sessionExpired } = useAuth();
  const { data: clinic } = useApi("/public/clinic");
  const [mode, setMode] = useState("password");
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ identifier: "", password: "", code: "", rememberMe: true });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const identifierRef = useRef(null);
  const passwordRef = useRef(null);

  const codesAvailable = Boolean(clinic?.codes?.sms || clinic?.codes?.email);
  const identifier = form.identifier.trim();

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function identifierError() {
    if (!identifier) return t("login.identifierRequired");
    if (identifier.includes("@") && !EMAIL_PATTERN.test(identifier)) return t("login.emailInvalid");
    return "";
  }

  const done = () => navigate(location.state?.from || "/", { replace: true });

  async function sendCode() {
    setMessage("");
    setBusy(true);
    try {
      await api.post("/auth/code", { purpose: "login", identifier, language: i18n.language });
      setCodeSent(true);
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function submitCode() {
    if (!codeSent) return sendCode();
    if (form.code.length !== 6) return setErrors({ code: t("oneTimeCode.required") });
    try {
      await loginWithCode({ identifier, code: form.code });
      return done();
    } catch (error) {
      return setMessage(getErrorMessage(error));
    }
  }

  async function submitPassword() {
    if (!form.password) {
      setErrors({ password: t("login.passwordRequired") });
      return passwordRef.current?.focus();
    }
    try {
      await login({ email: identifier, password: form.password, rememberMe: form.rememberMe });
      return done();
    } catch (error) {
      const status = error.response?.status;
      return setMessage(status === 401 || status === 400 ? t("login.invalidCredentials") : getErrorMessage(error, t("login.signInFailed")));
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    const problem = identifierError();
    if (problem) {
      setErrors({ identifier: problem });
      return identifierRef.current?.focus();
    }
    return mode === "code" ? submitCode() : submitPassword();
  }

  return (
    <AuthLayout
      description={t("login.description")}
      error={message}
      footer={
        <>
          {t("login.newHere")}{" "}
          <AuthLink state={location.state} to="/signup">
            {t("login.createAccount")}
          </AuthLink>
        </>
      }
      title={t("login.title")}
    >
      {sessionExpired && !message ? (
        <div className="mb-4 rounded-lg bg-info-soft p-3 text-sm text-info" role="status">
          {t("login.sessionEnded")}
        </div>
      ) : null}

      {codesAvailable ? (
        <Tabs
          ariaLabel={t("login.howToSignIn")}
          className="mb-4"
          items={[
            { value: "password", label: t("login.withPassword") },
            { value: "code", label: t("login.withCode") },
          ]}
          onChange={(value) => {
            setMode(value);
            setCodeSent(false);
            setMessage("");
            setErrors({});
          }}
          value={mode}
        />
      ) : null}

      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        <Input
          ref={identifierRef}
          autoCapitalize="none"
          autoComplete="username"
          disabled={codeSent}
          error={errors.identifier}
          icon={FiMail}
          label={t("account.loginIdentifier")}
          onChange={(event) => update("identifier", event.target.value)}
          placeholder={t("account.loginIdentifierPlaceholder")}
          required
          value={form.identifier}
        />

        {mode === "password" ? (
          <>
            <PasswordInput
              ref={passwordRef}
              autoComplete="current-password"
              error={errors.password}
              label={t("login.password")}
              onChange={(event) => update("password", event.target.value)}
              value={form.password}
            />
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <label className="flex min-h-11 items-center gap-2 text-sm text-fg-secondary">
                <input checked={form.rememberMe} onChange={(event) => update("rememberMe", event.target.checked)} type="checkbox" />
                {t("common.rememberMe")}
              </label>
              <AuthLink to="/forgot-password">{t("login.forgot")}</AuthLink>
            </div>
          </>
        ) : null}

        {mode === "code" && codeSent ? <CodeInput error={errors.code} onChange={(value) => update("code", value)} onResend={sendCode} sentTo={identifier} value={form.code} /> : null}

        <Button className="w-full" loading={loading || busy} size="lg" type="submit">
          {mode === "code" && !codeSent ? t("oneTimeCode.send") : t("login.submit")}
        </Button>
        {codeSent ? (
          <Button className="w-full" onClick={() => setCodeSent(false)} size="lg" variant="ghost">
            {t("oneTimeCode.change")}
          </Button>
        ) : null}
      </form>
    </AuthLayout>
  );
}
