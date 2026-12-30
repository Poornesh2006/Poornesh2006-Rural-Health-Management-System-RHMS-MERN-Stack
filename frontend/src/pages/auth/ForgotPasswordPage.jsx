import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { FiMail } from "react-icons/fi";
import { CodeInput } from "../../components/auth/CodeInput";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { PasswordInput } from "../../components/ui/PasswordInput";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { AuthLayout, AuthLink } from "../../layouts/AuthLayout";
import { api } from "../../services/api";
import { STRONG_PASSWORD } from "../../utils/password";

/** Reset a password: who are you → code → new password. */
export function ForgotPasswordPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState("identifier");
  const [form, setForm] = useState({ identifier: "", code: "", password: "", confirm: "" });
  const [token, setToken] = useState("");
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors({});
  };
  const identifier = form.identifier.trim();

  async function run(action) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const sendCode = () =>
    run(async () => {
      await api.post("/auth/code", { purpose: "reset", identifier, language: i18n.language });
      setStep("code");
    });

  function handleSubmit(event) {
    event.preventDefault();
    if (step === "identifier") {
      if (identifier.length < 3) return setErrors({ identifier: t("login.identifierRequired") });
      return sendCode();
    }
    if (step === "code") {
      if (form.code.length !== 6) return setErrors({ code: t("oneTimeCode.required") });
      return run(async () => {
        const response = await api.post("/auth/reset-code", { identifier, code: form.code });
        setToken(response.data.data.token);
        setStep("password");
      });
    }
    if (!STRONG_PASSWORD.test(form.password)) return setErrors({ password: t("account.tooWeak") });
    if (form.password !== form.confirm) return setErrors({ confirm: t("account.mismatch") });
    return run(async () => {
      await api.post("/auth/reset-password", { token, password: form.password });
      toast.success(t("reset.done"));
      navigate("/login", { replace: true });
    });
  }

  return (
    <AuthLayout description={t(`reset.${step}Hint`)} error={message} footer={<AuthLink to="/login">{t("reset.back")}</AuthLink>} title={t("reset.title")}>
      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        {step === "identifier" ? (
          <Input
            autoCapitalize="none"
            autoComplete="username"
            error={errors.identifier}
            icon={FiMail}
            label={t("account.loginIdentifier")}
            onChange={(event) => update("identifier", event.target.value)}
            placeholder={t("account.loginIdentifierPlaceholder")}
            required
            value={form.identifier}
          />
        ) : null}
        {step === "code" ? <CodeInput error={errors.code} onChange={(value) => update("code", value)} onResend={sendCode} sentTo={identifier} value={form.code} /> : null}
        {step === "password" ? (
          <>
            <PasswordInput autoComplete="new-password" error={errors.password} hint={t("account.rules")} label={t("account.newPassword")} onChange={(event) => update("password", event.target.value)} value={form.password} />
            <PasswordInput autoComplete="new-password" error={errors.confirm} label={t("account.confirmPassword")} onChange={(event) => update("confirm", event.target.value)} value={form.confirm} />
          </>
        ) : null}
        <Button className="w-full" loading={busy} size="lg" type="submit">
          {step === "identifier" ? t("oneTimeCode.send") : step === "code" ? t("oneTimeCode.check") : t("reset.save")}
        </Button>
      </form>
    </AuthLayout>
  );
}
