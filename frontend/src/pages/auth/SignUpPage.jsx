import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FiMail, FiPhone } from "react-icons/fi";
import { CodeInput } from "../../components/auth/CodeInput";
import { Button } from "../../components/ui/Button";
import { Input, Select } from "../../components/ui/Input";
import { PasswordInput } from "../../components/ui/PasswordInput";
import { LoadingBlock } from "../../components/ui/Spinner";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useAuth } from "../../context/AuthContext";
import { useApi } from "../../hooks/useApi";
import { AuthLayout, AuthLink } from "../../layouts/AuthLayout";
import { api } from "../../services/api";
import { STRONG_PASSWORD } from "../../utils/password";

const EMPTY = { firstName: "", lastName: "", gender: "", dateOfBirth: "", phone: "", email: "", village: "", password: "", code: "", acceptTerms: false };
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** New patient account: details first, then the code sent to their phone (or email). */
export function SignUpPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { signUp } = useAuth();
  const { data, loading } = useApi("/public/clinic");
  const [form, setForm] = useState(EMPTY);
  const [step, setStep] = useState("details");
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const codes = data?.codes || {};
  const emailNeeded = !codes.sms;
  const phone = form.phone.replace(/\D/g, "").slice(-10);
  const email = form.email.trim();

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }
  const field = (name) => ({ error: errors[name], onChange: (event) => update(name, event.target.value), value: form[name] });

  function check() {
    const found = {};
    if (!form.firstName.trim()) found.firstName = t("signup.need.firstName");
    if (!form.lastName.trim()) found.lastName = t("signup.need.lastName");
    if (!form.gender) found.gender = t("signup.need.gender");
    if (!form.dateOfBirth || form.dateOfBirth > today()) found.dateOfBirth = t("signup.need.dateOfBirth");
    if (!/^[6-9]\d{9}$/.test(phone)) found.phone = t("signup.need.phone");
    if (emailNeeded && !email) found.email = t("signup.need.emailForCode");
    else if (email && !/^\S+@\S+\.\S+$/.test(email)) found.email = t("login.emailInvalid");
    if (!STRONG_PASSWORD.test(form.password)) found.password = t("account.tooWeak");
    if (!form.acceptTerms) found.acceptTerms = t("signup.need.terms");
    return found;
  }

  async function sendCode() {
    setBusy(true);
    setMessage("");
    try {
      await api.post("/auth/code", { purpose: "signup", identifier: phone, email, language: i18n.language });
      setStep("code");
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function createAccount() {
    if (form.code.length !== 6) return setErrors({ code: t("oneTimeCode.required") });
    setBusy(true);
    try {
      await signUp({ ...form, phone, email, language: i18n.language });
      toast.success(t("signup.welcome"));
      return navigate(location.state?.from || "/", { replace: true });
    } catch (error) {
      // Something in the details needs a change (not the code itself).
      const problem = error.response?.data?.errors?.[0]?.field;
      if (problem && problem !== "code") {
        setErrors({ [problem]: getErrorMessage(error) });
        setForm((current) => ({ ...current, code: "" }));
        setStep("details");
      }
      return setMessage(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    if (step === "code") return createAccount();
    const found = check();
    setErrors(found);
    if (!Object.keys(found).length) return sendCode();
    return window.requestAnimationFrame(() => document.querySelector("form [aria-invalid=true]")?.focus());
  }

  const footer = (
    <>
      {t("signup.haveAccount")}{" "}
      <AuthLink state={location.state} to="/login">
        {t("login.submit")}
      </AuthLink>
    </>
  );

  if (loading || (data && !codes.sms && !codes.email)) {
    return (
      <AuthLayout footer={footer} title={t("signup.title")}>
        {loading ? <div className="flex min-h-[46rem] items-center justify-center"><LoadingBlock label={t("common.loading")} /></div> : <p className="text-fg-secondary">{t("signup.closed", { phone: data.clinic.contactPhone })}</p>}
      </AuthLayout>
    );
  }

  return (
    <AuthLayout description={step === "details" ? t("signup.description") : t("signup.codeHint")} error={message} footer={footer} title={t("signup.title")}>
      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        {step === "details" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input {...field("firstName")} autoComplete="given-name" label={t("signup.firstName")} required />
              <Input {...field("lastName")} autoComplete="family-name" label={t("signup.lastName")} required />
              <Select {...field("gender")} label={t("signup.gender")} required>
                <option value="">{t("signup.choose")}</option>
                {["female", "male", "other"].map((value) => (
                  <option key={value} value={value}>
                    {t(`signup.genders.${value}`)}
                  </option>
                ))}
              </Select>
              <Input {...field("dateOfBirth")} autoComplete="bday" label={t("signup.dateOfBirth")} max={today()} min="1905-01-01" required type="date" />
            </div>
            <Input {...field("phone")} autoComplete="tel-national" hint={codes.sms ? t("signup.phoneHint") : undefined} icon={FiPhone} label={t("signup.phone")} required type="tel" />
            <Input
              {...field("email")}
              autoComplete="email"
              hint={emailNeeded ? t("signup.emailForCode") : t("signup.emailHint")}
              icon={FiMail}
              label={emailNeeded ? t("login.email") : t("signup.emailOptional")}
              required={emailNeeded}
              type="email"
            />
            <Input {...field("village")} autoComplete="address-level2" label={t("signup.village")} />
            <PasswordInput {...field("password")} autoComplete="new-password" hint={t("account.rules")} label={t("signup.password")} />
            <div>
              <label className="flex min-h-11 items-start gap-3 py-2 text-sm text-fg-secondary">
                <input
                  aria-invalid={errors.acceptTerms ? true : undefined}
                  checked={form.acceptTerms}
                  className="mt-0.5 shrink-0"
                  onChange={(event) => update("acceptTerms", event.target.checked)}
                  type="checkbox"
                />
                <span>
                  {t("signup.accept")}{" "}
                  <Link className="font-medium text-primary underline" target="_blank" to="/terms">
                    {t("site.terms")}
                  </Link>
                  {" · "}
                  <Link className="font-medium text-primary underline" target="_blank" to="/privacy">
                    {t("site.privacy")}
                  </Link>
                </span>
              </label>
              {errors.acceptTerms ? (
                <p className="text-sm text-danger" role="alert">
                  {errors.acceptTerms}
                </p>
              ) : null}
            </div>
          </>
        ) : (
          <CodeInput error={errors.code} onChange={(value) => update("code", value)} onResend={sendCode} sentTo={codes.sms ? phone : email} value={form.code} />
        )}
        <Button className="w-full" loading={busy} size="lg" type="submit">
          {step === "details" ? t("signup.next") : t("signup.create")}
        </Button>
        {step === "code" ? (
          <Button className="w-full" onClick={() => setStep("details")} size="lg" variant="ghost">
            {t("signup.back")}
          </Button>
        ) : null}
      </form>
    </AuthLayout>
  );
}
