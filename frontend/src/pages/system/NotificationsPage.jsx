import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { EmptyState, ErrorState } from "../../components/ui/EmptyState";
import { Select } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { LoadingBlock } from "../../components/ui/Spinner";
import { getErrorMessage, useToast } from "../../components/ui/Toast";
import { api } from "../../services/api";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { formatDateTime } from "../../utils/care-plan";

const CATEGORIES = ["follow_up", "pharmacy", "appointment", "queue", "laboratory", "vaccination", "system", "security"];
const PRIORITIES = ["normal", "high", "critical"];
const PRIORITY_TONE = { critical: "danger", high: "warning" };

/** Every notification for the signed-in person (patients and staff). */
export function NotificationsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const [filters, setFilters] = useState({ category: "", priority: "" });
  const [state, setState] = useState({ items: [], unreadCount: 0, loading: true, error: "" });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
      const response = await api.get("/notifications", { params });
      setState({ items: response.data.data.items, unreadCount: response.data.data.unreadCount, loading: false, error: "" });
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error: getErrorMessage(error, t("notifications.loadError")) }));
    }
  }, [filters, t]);

  useEffect(() => {
    load();
  }, [load]);

  async function run(action) {
    try {
      await action();
      await load();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader breadcrumbs={getBreadcrumbs("/notifications")} description={t("notifications.pageDescription")} title={t("notifications.pageTitle")} />

      <Card>
        <CardHeader
          action={
            state.unreadCount ? (
              <Button onClick={() => run(() => api.post("/notifications/read-all"))} size="sm" variant="secondary">
                {t("notifications.markAllRead")}
              </Button>
            ) : null
          }
          title={t("notifications.unread", { count: state.unreadCount })}
        />
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:max-w-xl">
            <Select aria-label={t("notifications.category")} onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))} value={filters.category}>
              <option value="">{t("notifications.allCategories")}</option>
              {CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {t(`notifications.categories.${value}`)}
                </option>
              ))}
            </Select>
            <Select aria-label={t("notifications.priority")} onChange={(event) => setFilters((current) => ({ ...current, priority: event.target.value }))} value={filters.priority}>
              <option value="">{t("notifications.allPriorities")}</option>
              {PRIORITIES.map((value) => (
                <option key={value} value={value}>
                  {t(`notifications.priorities.${value}`)}
                </option>
              ))}
            </Select>
          </div>

          {state.error ? <ErrorState description={state.error} onRetry={load} /> : null}
          {state.loading && !state.items.length ? <LoadingBlock /> : null}
          {!state.loading && !state.error && !state.items.length ? <EmptyState compact title={t("notifications.empty")} /> : null}

          <ul className="space-y-3">
            {state.items.map((item) => (
              <li key={item._id} className={`rounded-xl border p-4 ${item.readAt ? "border-line" : "border-primary/40 bg-primary-soft/40"}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-fg">{item.title}</h3>
                    {item.message ? <p className="mt-1 text-sm text-fg-secondary">{item.message}</p> : null}
                    {item.createdAt ? <p className="mt-1 text-xs text-fg-muted">{formatDateTime(item.createdAt)}</p> : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PRIORITY_TONE[item.priority] ? <Badge tone={PRIORITY_TONE[item.priority]}>{t(`notifications.priorities.${item.priority}`)}</Badge> : null}
                    {!item.readAt ? <Badge tone="brand">{t("notifications.new")}</Badge> : null}
                  </div>
                </div>
                {!item.readAt || item.actionUrl ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {!item.readAt ? (
                      <Button onClick={() => run(() => api.patch(`/notifications/${item._id}/read`))} size="sm" variant="secondary">
                        {t("notifications.markRead")}
                      </Button>
                    ) : null}
                    {item.actionUrl?.startsWith("/") ? (
                      <Link to={item.actionUrl}>
                        <Button asChild size="sm" variant="outline">
                          {t("notifications.open")}
                        </Button>
                      </Link>
                    ) : null}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
