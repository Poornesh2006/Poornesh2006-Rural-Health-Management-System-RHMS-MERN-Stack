import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FiCheckCircle, FiRefreshCw, FiSearch, FiXCircle } from "react-icons/fi";
import { ColumnChart } from "../../components/charts/Charts";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { DataTable } from "../../components/ui/DataTable";
import { Dialog } from "../../components/ui/Dialog";
import { ErrorState } from "../../components/ui/EmptyState";
import { Input, Select } from "../../components/ui/Input";
import { Pagination } from "../../components/ui/Pagination";
import { StatCard } from "../../components/ui/StatCard";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { formatDay, formatWhen } from "../../utils/format";
import { n } from "../../utils/names";

const STATUSES = ["queued", "sent", "delivered", "failed", "not_sent", "cancelled"];
const TONES = { delivered: "success", sent: "success", failed: "danger", queued: "info", sending: "info", not_sent: "warning", cancelled: "neutral" };
export const CHANNELS = ["email", "sms", "whatsapp", "push"];

export const useMessageNames = () => {
  const { t } = useTranslation();
  return {
    channel: (value) => t(`messageCenter.channels.${value}`),
    template: (code) => t(`messageCenter.templates.${code}`, { defaultValue: String(code || "").replaceAll("_", " ") }),
    status: (value) => t(`messageCenter.statuses.${value}`),
  };
};

/** Figures for today, then every message with filters and a resend button. */
export function MessageLog({ codes }) {
  const { t } = useTranslation();
  const toast = useToast();
  const names = useMessageNames();
  const [filters, setFilters] = useState({ search: "", channel: "", status: "", code: "", from: "", to: "" });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState("");
  const stats = useApi("/messages/stats", undefined, { every: 30000 });
  const channels = useApi("/messages/channels");
  const log = useApi("/messages", { ...filters, search, page, limit: 20 }, { every: 30000 });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(filters.search.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  const set = (key) => (event) => {
    setFilters((current) => ({ ...current, [key]: event.target.value }));
    if (key !== "search") setPage(1);
  };

  async function resend(message) {
    setBusy(message.id);
    try {
      await api.post(`/messages/${message.id}/resend`);
      toast.success(t("messageCenter.resent"));
      setOpen(null);
      await Promise.all([log.reload({ quiet: true }), stats.reload({ quiet: true })]);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy("");
    }
  }

  const figures = stats.data;
  const columns = [
    { key: "createdAt", label: t("messageCenter.time"), render: (value) => <span className="whitespace-nowrap">{formatWhen(value)}</span> },
    {
      key: "recipientName",
      label: t("messageCenter.to"),
      render: (value, row) => (
        <span>
          <span className="font-medium">{value || "—"}</span>
          <span className="block break-all text-xs text-fg-muted">{row.address}</span>
        </span>
      ),
    },
    { key: "templateCode", label: t("messageCenter.message"), render: (value) => names.template(value) },
    { key: "channel", label: t("messageCenter.channel"), render: (value) => names.channel(value) },
    { key: "status", label: t("messageCenter.status"), render: (value) => <Badge tone={TONES[value]}>{names.status(value)}</Badge> },
    {
      key: "actions",
      label: t("messageCenter.actions"),
      render: (_value, row) => (
        <Button onClick={() => setOpen(row)} size="sm" variant="secondary">
          {t("messageCenter.view")}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <section aria-label={t("messageCenter.figures")} className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label={t("messageCenter.sentToday")} value={figures?.sentToday} />
        <StatCard detail={t("messageCenter.last7")} label={t("messageCenter.deliveryRate")} value={figures ? (figures.deliveryRate == null ? "—" : `${figures.deliveryRate}%`) : undefined} />
        <StatCard label={t("messageCenter.failedToday")} value={figures?.failedToday} />
        <StatCard detail={t("messageCenter.waitingHint")} label={t("messageCenter.waiting")} value={figures?.waiting} />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader title={t("messageCenter.lastWeek")} />
          <CardContent>
            {figures ? (
              <ColumnChart
                data={figures.daily.map((day) => ({ key: day.day, label: formatDay(day.day), short: formatDay(day.day, { weekday: "short" }), value: day.sent, second: day.failed }))}
                secondLabel={names.status("failed")}
                seriesLabel={names.status("sent")}
                title={t("messageCenter.lastWeek")}
              />
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader description={t("messageCenter.quietHours", channels.data?.quietHours || { start: "21:00", end: "07:00" })} title={t("messageCenter.connections")} />
          <CardContent>
            <ul className="divide-y divide-line">
              {(channels.data?.channels || []).map((item) => (
                <li key={item.channel} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="font-medium text-fg">{names.channel(item.channel)}</span>
                  <span className={`flex min-w-0 items-center gap-1.5 ${item.live ? "text-success" : "text-warning"}`}>
                    {item.live ? <FiCheckCircle aria-hidden="true" /> : <FiXCircle aria-hidden="true" />}
                    {item.live ? t("messageCenter.connected") : t("messageCenter.notConnected")}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-fg-muted">{t("messageCenter.connectHint")}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader title={t("messageCenter.log")} />
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <Input icon={FiSearch} label={t("common.search")} onChange={set("search")} placeholder={t("messageCenter.searchHint")} value={filters.search} wrapperClassName="lg:col-span-2" />
            <Select label={t("messageCenter.channel")} onChange={set("channel")} value={filters.channel}>
              <option value="">{t("messageCenter.all")}</option>
              {CHANNELS.map((value) => (
                <option key={value} value={value}>
                  {names.channel(value)}
                </option>
              ))}
            </Select>
            <Select label={t("messageCenter.status")} onChange={set("status")} value={filters.status}>
              <option value="">{t("messageCenter.all")}</option>
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {names.status(value)}
                </option>
              ))}
            </Select>
            <Select label={t("messageCenter.message")} onChange={set("code")} value={filters.code}>
              <option value="">{t("messageCenter.all")}</option>
              {codes.map((value) => (
                <option key={value} value={value}>
                  {names.template(value)}
                </option>
              ))}
            </Select>
            <Input label={t("messageCenter.from")} max={filters.to || undefined} onChange={set("from")} type="date" value={filters.from} />
          </div>
          {log.error ? (
            <ErrorState description={log.error} onRetry={log.reload} />
          ) : (
            <DataTable caption={t("messageCenter.log")} columns={columns} emptyDescription={t("messageCenter.emptyHint")} emptyTitle={t("messageCenter.empty")} loading={log.loading && !log.data} rows={log.data?.items} />
          )}
          {log.data ? <Pagination limit={20} onChange={setPage} page={page} total={log.data.pagination.total} /> : null}
        </CardContent>
      </Card>

      <Dialog
        footer={
          open?.canResend ? (
            <Button loading={busy === open.id} onClick={() => resend(open)}>
              <FiRefreshCw aria-hidden="true" /> {t("messageCenter.resend")}
            </Button>
          ) : null
        }
        onClose={() => setOpen(null)}
        open={Boolean(open)}
        title={open ? names.template(open.templateCode) : ""}
      >
        {open ? (
          <div className="space-y-4 text-sm">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
              {[
                [t("messageCenter.to"), `${n(open.recipientName) || ""} ${open.address}`],
                [t("messageCenter.channel"), names.channel(open.channel)],
                [t("messageCenter.status"), names.status(open.status)],
                [t("messageCenter.time"), formatWhen(open.createdAt)],
                [t("messageCenter.sendsAt"), formatWhen(open.nextAttemptAt)],
                [t("messageCenter.sentAt"), formatWhen(open.sentAt)],
                [t("messageCenter.deliveredAt"), formatWhen(open.deliveredAt)],
                [t("messageCenter.attempts"), open.attempts || ""],
                [t("messageCenter.problem"), open.error],
                ["", open.isFallback ? t("messageCenter.fallback") : ""],
              ]
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label || value} className="contents">
                    <dt className="text-fg-muted">{label}</dt>
                    <dd className="break-words text-fg">{value}</dd>
                  </div>
                ))}
            </dl>
            <div className="rounded-lg bg-surface-muted p-3">
              {open.subject ? <p className="mb-1 font-semibold text-fg">{open.subject}</p> : null}
              <p className="whitespace-pre-wrap break-words text-fg-secondary">{open.body}</p>
            </div>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
