import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiEdit2, FiPhoneCall } from "react-icons/fi";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { serverFieldErrors } from "../../utils/care-plan";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { Dialog } from "../ui/Dialog";
import { Input } from "../ui/Input";
import { getErrorMessage, useToast } from "../ui/Toast";
import { ClinicLine } from "./ClinicLine";
import { PatientQrCode } from "./PatientQrCode";
import { n } from "../../utils/names";

/* Cards on the patient's home page: token, check-in card, emergency contact. */

/** Today's token, refreshed every 20 seconds. Nothing is shown without a token. */
export function MyTokenCard() {
  const { t } = useTranslation();
  const { data } = useApi("/me/queue", undefined, { every: 20000 });
  if (!data) return null;
  const now = data.status === "called" || data.status === "in_consultation";
  return (
    <Card className={now ? "border-primary bg-primary-soft" : ""} role="status">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div>
          <p className="text-sm font-medium text-fg-secondary">{t("myToken.title")}</p>
          <p className="ui-stat text-4xl font-bold text-primary">{data.token}</p>
        </div>
        <div className="min-w-0 flex-1 basis-48">
          <p className="text-lg font-semibold text-fg">{now ? t("myToken.goIn") : data.status === "skipped" ? t("myToken.skipped") : t("myToken.ahead", { count: data.ahead })}</p>
          <p className="text-sm text-fg-secondary">
            {[n(data.doctorName) || data.department, data.status === "waiting" && data.waitMinutes ? t("myToken.wait", { minutes: data.waitMinutes }) : "", data.nowServing && !now ? t("myToken.nowServing", { token: data.nowServing }) : ""].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
    </Card>
  );
}

/** The QR card shown at the front desk. Tap to enlarge. */
export function MyQrCard({ profile }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (!profile.qrCodeValue) return null;
  const label = t("myCard.qrLabel", { name: n(profile.fullName) });
  return (
    <Card>
      <CardHeader description={t("myCard.hint")} title={t("myCard.title")} />
      <CardContent className="flex flex-col items-center gap-3">
        <PatientQrCode label={label} size={160} value={profile.qrCodeValue} />
        <p className="font-medium text-fg">{profile.patientId}</p>
        <Button className="w-full" onClick={() => setOpen(true)} size="lg" variant="secondary">
          {t("myCard.show")}
        </Button>
      </CardContent>
      <Dialog
        footer={
          <Button onClick={() => window.print()} variant="secondary">
            {t("checkIn.print")}
          </Button>
        }
        onClose={() => setOpen(false)}
        open={open}
        size="sm"
        title={t("myCard.title")}
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <PatientQrCode label={label} size={280} value={profile.qrCodeValue} />
          <p className="text-lg font-semibold text-fg">{n(profile.fullName)}</p>
          <p className="text-fg-muted">{profile.patientId}</p>
          <ClinicLine />
        </div>
      </Dialog>
    </Card>
  );
}

/** Email and "who to call in an emergency", which patients keep up to date themselves. */
export function ContactCard({ profile, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  function edit() {
    setForm(Object.fromEntries(["emergencyContactName", "emergencyContactRelation", "emergencyContact", "email"].map((key) => [key, profile[key] || ""])));
    setErrors({});
    setOpen(true);
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await api.put("/me/contact", form);
      onSaved(response.data.data);
      setOpen(false);
      toast.success(t("messageCenter.saved"));
    } catch (error) {
      const found = serverFieldErrors(error);
      setErrors(found);
      if (!Object.keys(found).length) toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value });
  return (
    <Card>
      <CardHeader
        action={
          <Button onClick={edit} size="sm" variant="secondary">
            <FiEdit2 aria-hidden="true" /> {profile.emergencyContact ? t("messageCenter.edit") : t("myContact.add")}
          </Button>
        }
        title={t("myContact.title")}
      />
      <CardContent className="text-sm">
        {profile.emergencyContact ? (
          <a className="flex min-h-11 items-center gap-3 text-fg" href={`tel:${profile.emergencyContact}`}>
            <FiPhoneCall aria-hidden="true" className="text-primary" size={18} />
            <span>
              <span className="font-medium">
                {n(profile.emergencyContactName) || profile.emergencyContact}
                {profile.emergencyContactRelation ? ` (${profile.emergencyContactRelation})` : ""}
              </span>
              {profile.emergencyContactName ? <span className="block text-fg-muted">{profile.emergencyContact}</span> : null}
            </span>
          </a>
        ) : (
          <p className="text-fg-muted">{t("myContact.none")}</p>
        )}
        <p className="mt-2 break-all text-fg-muted">
          {t("myContact.email")}: {profile.email || t("myContact.noEmail")}
        </p>
      </CardContent>
      <Dialog
        footer={
          <>
            <Button onClick={() => setOpen(false)} variant="secondary">
              {t("common.cancel")}
            </Button>
            <Button form="contact-form" loading={saving} type="submit">
              {t("common.save")}
            </Button>
          </>
        }
        onClose={() => setOpen(false)}
        open={open}
        title={t("myContact.title")}
      >
        <form className="space-y-4" id="contact-form" noValidate onSubmit={submit}>
          <Input error={errors.emergencyContactName} label={t("myContact.name")} onChange={set("emergencyContactName")} value={form.emergencyContactName || ""} />
          <Input error={errors.emergencyContactRelation} hint={t("myContact.relationHint")} label={t("myContact.relation")} onChange={set("emergencyContactRelation")} value={form.emergencyContactRelation || ""} />
          <Input error={errors.emergencyContact} inputMode="tel" label={t("myContact.phone")} onChange={set("emergencyContact")} type="tel" value={form.emergencyContact || ""} />
          <Input autoComplete="email" error={errors.email} hint={t("myContact.emailHint")} label={t("myContact.email")} onChange={set("email")} type="email" value={form.email || ""} />
        </form>
      </Dialog>
    </Card>
  );
}
