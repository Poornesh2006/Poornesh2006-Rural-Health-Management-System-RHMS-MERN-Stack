import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FiSlash } from "react-icons/fi";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { useConfirm } from "../../components/ui/ConfirmDialog";
import { DataTable } from "../../components/ui/DataTable";
import { ErrorState } from "../../components/ui/EmptyState";
import { Input } from "../../components/ui/Input";
import { Pagination } from "../../components/ui/Pagination";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { serverFieldErrors } from "../../utils/care-plan";
import { formatDay } from "../../utils/format";

const PAGE = 15;

/** Numbers and addresses that never get an email, SMS or WhatsApp message. */
export function DoNotContact() {
  const { t } = useTranslation();
  const toast = useToast();
  const confirm = useConfirm();
  const { data, loading, error, reload, setData } = useApi("/messages/blocks");
  const [form, setForm] = useState({ address: "", reason: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);

  async function add(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await api.post("/messages/blocks", form);
      setData(response.data.data);
      setForm({ address: "", reason: "" });
      setErrors({});
      toast.success(t("blocks.added"));
    } catch (failure) {
      setErrors(serverFieldErrors(failure));
      toast.error(getErrorMessage(failure));
    } finally {
      setSaving(false);
    }
  }

  async function remove(row) {
    const ok = await confirm({ title: t("blocks.removeTitle"), message: t("blocks.removeMessage", { address: row.address }), confirmLabel: t("blocks.remove") });
    if (!ok) return;
    try {
      const response = await api.delete(`/messages/blocks/${row.id}`);
      setData(response.data.data);
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    }
  }

  return (
    <Card>
      <CardHeader description={t("blocks.description")} title={t("blocks.title")} />
      <CardContent className="space-y-5">
        <form className="grid items-start gap-3 sm:grid-cols-[1fr_1fr_auto]" noValidate onSubmit={add}>
          <Input error={errors.address} label={t("blocks.address")} onChange={(event) => setForm({ ...form, address: event.target.value })} required value={form.address} />
          <Input label={t("blocks.reason")} onChange={(event) => setForm({ ...form, reason: event.target.value })} value={form.reason} />
          <Button className="sm:mt-[1.625rem]" loading={saving} size="lg" type="submit">
            <FiSlash aria-hidden="true" /> {t("blocks.add")}
          </Button>
        </form>
        {error ? <ErrorState description={error} onRetry={reload} /> : null}
        <DataTable
          columns={[
            { key: "address", label: t("blocks.address"), render: (value) => <span className="break-all">{value}</span> },
            { key: "reason", label: t("blocks.reason") },
            { key: "createdAt", label: t("blocks.since"), render: (value) => formatDay(value) },
            {
              key: "actions",
              label: t("messageCenter.actions"),
              render: (_value, row) => (
                <Button onClick={() => remove(row)} size="sm" variant="ghost">
                  {t("blocks.remove")}
                </Button>
              ),
            },
          ]}
          emptyDescription={t("blocks.emptyHint")}
          emptyTitle={t("blocks.empty")}
          loading={loading && !data}
          rows={(data || []).slice((page - 1) * PAGE, page * PAGE)}
        />
        <Pagination limit={PAGE} onChange={setPage} page={page} total={data?.length || 0} />
      </CardContent>
    </Card>
  );
}
