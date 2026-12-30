import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { ErrorState } from "../ui/EmptyState";
import { Input } from "../ui/Input";
import { SkeletonRows } from "../ui/Skeleton";
import { getErrorMessage, useToast } from "../ui/Toast";

const FIELDS = ["name", "shortName", "phone", "email", "workingHours", "upiId"];
const ADDRESS = ["line2", "line1", "village", "block", "district", "state", "pinCode", "country"];

/** Admin: the clinic's name, contact details and UPI ID used on the website, messages and receipts. */
export function ClinicDetailsCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const { data, error, reload } = useApi("/system/clinic-settings");
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await api.put("/system/clinic", { ...form, latitude: form.latitude === "" ? null : form.latitude, longitude: form.longitude === "" ? null : form.longitude });
      setErrors({});
      toast.success(t("clinicDetails.saved"));
    } catch (failure) {
      const list = failure.response?.data?.errors || [];
      setErrors(Object.fromEntries(list.filter((item) => item.field).map((item) => [item.field.split(".").pop(), item.message])));
      toast.error(getErrorMessage(failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader description={t("clinicDetails.description")} title={t("clinicDetails.title")} />
      <CardContent>
        {error ? <ErrorState description={error} onRetry={reload} /> : null}
        {!form && !error ? <SkeletonRows /> : null}
        {form ? (
          <form className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" noValidate onSubmit={submit}>
            {FIELDS.map((key) => (
              <Input key={key} error={errors[key]} hint={key === "upiId" ? t("clinicDetails.upiHint") : undefined} label={t(`clinicDetails.${key}`)} onChange={(event) => setForm({ ...form, [key]: event.target.value })} value={form[key]} />
            ))}
            {ADDRESS.map((key) => (
              <Input key={key} error={errors[key]} label={t(`clinicDetails.${key}`)} onChange={(event) => setForm({ ...form, address: { ...form.address, [key]: event.target.value } })} value={form.address[key] || ""} />
            ))}
            {["latitude", "longitude"].map((key) => (
              <Input key={key} error={errors[key]} hint={t("clinicDetails.mapHint")} inputMode="decimal" label={t(`clinicDetails.${key}`)} onChange={(event) => setForm({ ...form, [key]: event.target.value })} value={form[key]} />
            ))}
            <Button className="w-full sm:col-span-2 sm:w-auto sm:justify-self-start lg:col-span-3" loading={saving} size="lg" type="submit">
              {t("common.save")}
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
