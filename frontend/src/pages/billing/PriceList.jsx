import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiPlus } from "react-icons/fi";
import { Toggle } from "../../components/settings/Toggle";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { DataTable } from "../../components/ui/DataTable";
import { Dialog } from "../../components/ui/Dialog";
import { ErrorState } from "../../components/ui/EmptyState";
import { Input, Select } from "../../components/ui/Input";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useAuth } from "../../context/AuthContext";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { serverFieldErrors } from "../../utils/care-plan";
import { formatRupees } from "../../utils/format";

const CATEGORIES = ["consultation", "laboratory", "pharmacy", "vaccination", "procedure", "other"];

/** What each service costs. Only admins change prices. */
export function PriceList() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi("/billing/prices");
  const [editing, setEditing] = useState(null);
  const canEdit = user?.role === "admin";

  const columns = [
    { key: "name", label: t("billing.service"), render: (value) => <span className="font-medium">{value}</span> },
    { key: "category", label: t("billing.category"), render: (value) => t(`billing.categories.${value}`) },
    { key: "price", label: t("billing.price"), render: (value) => <span className="tabular-nums">{formatRupees(value)}</span> },
    { key: "activeStatus", label: t("messageCenter.status"), render: (value) => <Badge tone={value ? "success" : "neutral"}>{value ? t("billing.inUse") : t("billing.notInUse")}</Badge> },
    ...(canEdit
      ? [
          {
            key: "actions",
            label: t("messageCenter.actions"),
            render: (_value, row) => (
              <Button onClick={() => setEditing(row)} size="sm" variant="secondary">
                {t("messageCenter.edit")}
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      {canEdit ? (
        <Button onClick={() => setEditing({ name: "", category: "consultation", price: "", activeStatus: true })}>
          <FiPlus aria-hidden="true" /> {t("billing.addPrice")}
        </Button>
      ) : null}
      {error ? <ErrorState description={error} onRetry={reload} /> : <DataTable caption={t("billing.prices")} columns={columns} emptyDescription={t("billing.noPricesHint")} emptyTitle={t("billing.noPrices")} loading={loading && !data} rows={data || []} />}
      {editing ? (
        <PriceDialog
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload({ quiet: true });
          }}
          price={editing}
        />
      ) : null}
    </div>
  );
}

function PriceDialog({ price, onClose, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [form, setForm] = useState(price);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  async function submit(event) {
    event.preventDefault();
    if (form.price === "") return setErrors({ price: t("billing.need.price") });
    setSaving(true);
    try {
      const body = { name: form.name, category: form.category, price: Number(form.price), activeStatus: form.activeStatus };
      await (price.id ? api.put(`/billing/prices/${price.id}`, body) : api.post("/billing/prices", body));
      toast.success(t("messageCenter.saved"));
      return onSaved();
    } catch (error) {
      setErrors(serverFieldErrors(error));
      return toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      footer={
        <>
          <Button onClick={onClose} variant="secondary">
            {t("common.cancel")}
          </Button>
          <Button form="price-form" loading={saving} type="submit">
            {t("common.save")}
          </Button>
        </>
      }
      onClose={onClose}
      open
      title={price.id ? t("billing.editPrice") : t("billing.addPrice")}
    >
      <form className="space-y-4" id="price-form" noValidate onSubmit={submit}>
        <Input error={errors.name} label={t("billing.service")} maxLength={120} onChange={set("name")} required value={form.name} />
        <Select label={t("billing.category")} onChange={set("category")} value={form.category}>
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {t(`billing.categories.${category}`)}
            </option>
          ))}
        </Select>
        <Input error={errors.price} inputMode="decimal" label={`${t("billing.price")} (₹)`} min={0} onChange={set("price")} required step="0.01" type="number" value={form.price} />
        <Toggle checked={form.activeStatus} hint={t("billing.inUseHint")} id="price-active" label={t("billing.inUse")} onChange={(activeStatus) => setForm({ ...form, activeStatus })} />
      </form>
    </Dialog>
  );
}
