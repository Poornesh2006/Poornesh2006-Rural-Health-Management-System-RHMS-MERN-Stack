import { n } from "../../utils/names";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { FiPlus, FiSearch } from "react-icons/fi";
import { BILL_TONES } from "../../components/billing/BillDetails";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { DataTable } from "../../components/ui/DataTable";
import { ErrorState } from "../../components/ui/EmptyState";
import { Input, Select } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { Pagination } from "../../components/ui/Pagination";
import { StatCard } from "../../components/ui/StatCard";
import { Tabs } from "../../components/ui/Tabs";
import { useApi } from "../../hooks/useApi";
import { formatDay, formatRupees } from "../../utils/format";
import { BillDialog } from "./BillDialog";
import { NewBillDialog } from "./NewBillDialog";
import { PriceList } from "./PriceList";

/** Bills, payments and the price list. */
export function BillingPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "prices" ? "prices" : "bills";
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [openBill, setOpenBill] = useState(null);
  const summary = useApi("/billing/summary");
  const bills = useApi("/billing/invoices", { search, status, page, limit: 15 });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(text.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [text]);

  const refresh = () => Promise.all([summary.reload({ quiet: true }), bills.reload({ quiet: true })]);
  const figures = summary.data;

  const columns = [
    {
      key: "invoiceNumber",
      label: t("billing.bill"),
      render: (value, row) => (
        <span>
          <span className="font-medium">{value}</span>
          <span className="block text-xs text-fg-muted">{formatDay(row.issuedAt)}</span>
        </span>
      ),
    },
    {
      key: "patientName",
      label: t("picker.patient"),
      render: (value, row) => (
        <span>
          {n(value)}
          <span className="block text-xs text-fg-muted">{row.patientId}</span>
        </span>
      ),
    },
    { key: "total", label: t("bills.total"), render: (value) => <span className="tabular-nums">{formatRupees(value)}</span> },
    { key: "due", label: t("bills.due"), render: (value) => <span className="tabular-nums">{formatRupees(value)}</span> },
    { key: "status", label: t("messageCenter.status"), render: (value) => <Badge tone={BILL_TONES[value]}>{t(`bills.status.${value}`)}</Badge> },
    {
      key: "actions",
      label: t("messageCenter.actions"),
      render: (_value, row) => (
        <Button onClick={() => setOpenBill(row)} size="sm" variant="secondary">
          {row.due ? t("billing.takePayment") : t("messageCenter.view")}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        actions={
          <Button className="w-full sm:w-auto" onClick={() => setCreating(true)} size="lg">
            <FiPlus aria-hidden="true" /> {t("billing.new")}
          </Button>
        }
        description={t("billing.description")}
        title={t("billing.title")}
      />
      <section aria-label={t("messageCenter.figures")} className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard detail={figures ? t("billing.paymentsCount", { count: figures.paymentsToday }) : null} label={t("billing.today")} value={figures ? formatRupees(figures.today) : undefined} />
        <StatCard label={t("billing.month")} value={figures ? formatRupees(figures.month) : undefined} />
        <StatCard label={t("billing.stillDue")} value={figures ? formatRupees(figures.due) : undefined} />
        <StatCard label={t("billing.billsDue")} value={figures?.billsDue} />
      </section>
      <Tabs
        ariaLabel={t("billing.title")}
        items={[
          { value: "bills", label: t("billing.bills") },
          { value: "prices", label: t("billing.prices") },
        ]}
        onChange={(value) => setParams(value === "bills" ? {} : { tab: value }, { replace: true })}
        value={tab}
      />
      {tab === "prices" ? (
        <PriceList />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
            <Input icon={FiSearch} label={t("common.search")} onChange={(event) => setText(event.target.value)} placeholder={t("billing.searchHint")} value={text} />
            <Select
              label={t("messageCenter.status")}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              value={status}
            >
              <option value="">{t("messageCenter.all")}</option>
              {["due", "unpaid", "partly_paid", "paid", "cancelled"].map((value) => (
                <option key={value} value={value}>
                  {t(`bills.status.${value}`)}
                </option>
              ))}
            </Select>
          </div>
          {bills.error ? (
            <ErrorState description={bills.error} onRetry={bills.reload} />
          ) : (
            <DataTable caption={t("billing.bills")} columns={columns} emptyDescription={t("billing.emptyHint")} emptyTitle={t("billing.empty")} loading={bills.loading && !bills.data} rows={bills.data?.items} />
          )}
          {bills.data ? <Pagination limit={15} onChange={setPage} page={page} total={bills.data.pagination.total} /> : null}
        </div>
      )}
      {creating ? (
        <NewBillDialog
          onClose={() => setCreating(false)}
          onCreated={(bill) => {
            setCreating(false);
            setOpenBill(bill);
            refresh();
          }}
        />
      ) : null}
      {openBill ? (
        <BillDialog
          bill={openBill}
          onChanged={(bill) => {
            setOpenBill(bill);
            refresh();
          }}
          onClose={() => setOpenBill(null)}
        />
      ) : null}
    </div>
  );
}
