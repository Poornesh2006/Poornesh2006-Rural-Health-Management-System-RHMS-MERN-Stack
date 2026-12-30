import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiLock } from "react-icons/fi";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { n } from "../../utils/names";

const STRONG_PASSWORD = /^(?=.*[A-Z])(?=.*\d).{8,}$/;

/**
 * Shown instead of the app when the account has a temporary password
 * (e.g. a new patient login created by clinic staff).
 */
export function ChangePasswordPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { user, updateUser, logout } = useAuth();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function validate() {
    const next = {};
    if (!form.currentPassword) next.currentPassword = t("account.required");
    if (!STRONG_PASSWORD.test(form.newPassword)) next.newPassword = t("account.tooWeak");
    if (form.confirmPassword !== form.newPassword) next.confirmPassword = t("account.mismatch");
    return next;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSaving(true);
    try {
      await api.post("/auth/change-password", {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      updateUser({ mustChangePassword: false });
      toast.success(t("account.changed"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen items-start justify-center bg-canvas px-4 py-10 sm:items-center">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <span aria-hidden="true" className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <FiLock size={22} />
          </span>
          <h1 className="mt-4 text-2xl font-bold text-fg">{t("account.changeTitle")}</h1>
          <p className="mt-1 text-sm text-fg-secondary">{t("account.changeIntro")}</p>
          {user?.fullName ? <p className="mt-2 text-sm font-medium text-fg">{n(user.fullName)}</p> : null}
        </div>

        <form className="space-y-4 rounded-xl border border-line bg-surface p-6 shadow-soft" noValidate onSubmit={handleSubmit}>
          <Input
            autoComplete="current-password"
            error={errors.currentPassword}
            label={t("account.currentPassword")}
            onChange={(event) => update("currentPassword", event.target.value)}
            required
            type="password"
            value={form.currentPassword}
          />
          <Input
            autoComplete="new-password"
            error={errors.newPassword}
            hint={t("account.rules")}
            label={t("account.newPassword")}
            onChange={(event) => update("newPassword", event.target.value)}
            required
            type="password"
            value={form.newPassword}
          />
          <Input
            autoComplete="new-password"
            error={errors.confirmPassword}
            label={t("account.confirmPassword")}
            onChange={(event) => update("confirmPassword", event.target.value)}
            required
            type="password"
            value={form.confirmPassword}
          />
          <Button className="w-full" loading={saving} size="lg" type="submit">
            {t("account.save")}
          </Button>
        </form>

        <button className="mx-auto mt-4 block text-sm text-fg-muted underline hover:text-fg" onClick={logout} type="button">
          {t("common.signOut")}
        </button>
      </div>
    </div>
  );
}
