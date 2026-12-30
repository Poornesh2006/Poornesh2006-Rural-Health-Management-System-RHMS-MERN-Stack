import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../../services/api";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { Input, Textarea } from "../ui/Input";
import { getErrorMessage, useToast } from "../ui/Toast";

const EMPTY = { registrationNumber: "", qualification: "", specialization: "", languages: "", experienceYears: "", bio: "" };

/** A doctor's own professional details, shown to patients when they book. */
export function DoctorProfileCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get("/doctor-schedules/profile/me")
      .then((response) => {
        const profile = response.data.data;
        setForm({ ...EMPTY, ...profile, languages: profile.languages.join(", "), experienceYears: profile.experienceYears ?? "" });
      })
      .catch((error) => toast.error(getErrorMessage(error)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!form) return null;
  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await api.put("/doctor-schedules/profile/me", {
        registrationNumber: form.registrationNumber,
        qualification: form.qualification,
        specialization: form.specialization,
        languages: form.languages.split(",").map((item) => item.trim()).filter(Boolean),
        experienceYears: form.experienceYears === "" ? null : Number(form.experienceYears),
        bio: form.bio,
      });
      toast.success(t("doctorProfile.saved"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader description={t("doctorProfile.description")} eyebrow={t("doctorProfile.eyebrow")} title={t("doctorProfile.title")} />
      <CardContent>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={save}>
          <Input label={t("doctorProfile.qualification")} maxLength={120} onChange={set("qualification")} placeholder={t("doctorProfile.qualificationHint")} value={form.qualification} />
          <Input label={t("doctorProfile.specialization")} maxLength={80} onChange={set("specialization")} value={form.specialization} />
          <Input label={t("doctorProfile.registrationNumber")} maxLength={40} onChange={set("registrationNumber")} value={form.registrationNumber} />
          <Input label={t("doctorProfile.experienceYears")} max={60} min={0} onChange={set("experienceYears")} type="number" value={form.experienceYears} />
          <Input wrapperClassName="sm:col-span-2" hint={t("doctorProfile.languagesHint")} label={t("doctorProfile.languages")} onChange={set("languages")} value={form.languages} />
          <Textarea wrapperClassName="sm:col-span-2" label={t("doctorProfile.bio")} maxLength={600} onChange={set("bio")} rows={3} value={form.bio} />
          <div className="sm:col-span-2">
            <Button disabled={saving} type="submit">
              {saving ? t("doctorProfile.saving") : t("common.save")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
