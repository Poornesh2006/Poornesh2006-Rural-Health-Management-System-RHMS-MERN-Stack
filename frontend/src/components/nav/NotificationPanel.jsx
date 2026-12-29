import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { FiBellOff } from "react-icons/fi";
import { api } from "../../services/api";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Spinner } from "../ui/Spinner";
import { getErrorMessage } from "../ui/Toast";
import { codeLabel, tr } from "../../i18n";

function timeAgo(value) {
  if (!value) return "";
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(value).toLocaleDateString();
}

/** Bell dropdown: latest 5 notifications with "Mark all read". */
export function NotificationPanel({ onUnreadChange }) {
  const { t } = useTranslation();
  const [state, setState] = useState({ items: [], unreadCount: 0, loading: true, error: "" });

  async function loadNotifications() {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const response = await api.get("/notifications", { params: { limit: 5 } });
      const { items = [], unreadCount = 0 } = response.data.data || {};
      setState({ items, unreadCount, loading: false, error: "" });
      onUnreadChange?.(unreadCount);
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error: getErrorMessage(error, t("notifications.loadError")) }));
    }
  }

  async function markAllRead() {
    try {
      await api.post("/notifications/read-all");
      await loadNotifications();
    } catch {
      /* non-critical */
    }
  }

  useEffect(() => {
    loadNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div aria-label={t("common.notifications")} className="w-full rounded-xl border border-line bg-surface shadow-float sm:w-96" role="dialog">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <h2 className="text-base font-semibold text-fg">{t("common.notifications")}</h2>
        {state.unreadCount ? (
          <button className="text-sm font-medium text-primary hover:underline" onClick={markAllRead} type="button">
            {tr("shared.markAllRead")}
          </button>
        ) : null}
      </div>

      <div className="max-h-[60vh] overflow-y-auto">
        {state.loading ? (
          <div className="flex justify-center py-8 text-primary">
            <Spinner label={t("common.loading")} />
          </div>
        ) : null}
        {!state.loading && state.error ? (
          <div className="px-4 py-6 text-center text-sm">
            <p className="text-danger">{state.error}</p>
            <Button className="mt-3" onClick={loadNotifications} size="sm" variant="secondary">
              {t("common.retry")}
            </Button>
          </div>
        ) : null}
        {!state.loading && !state.error && !state.items.length ? (
          <div className="flex flex-col items-center px-4 py-8 text-center text-sm text-fg-muted">
            <FiBellOff aria-hidden="true" className="mb-2" size={22} />
            {t("notifications.empty")}
          </div>
        ) : null}
        {!state.loading && !state.error ? (
          <ul>
            {state.items.map((item) => (
              <li key={item._id} className={`border-b border-line px-4 py-3 last:border-0 ${item.isRead === false || item.readAt === null ? "bg-primary-soft" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-fg">{item.title}</p>
                  {item.priority === "critical" || item.priority === "high" ? (
                    <Badge tone={item.priority === "critical" ? "danger" : "warning"}>{codeLabel(item.priority)}</Badge>
                  ) : null}
                </div>
                <p className="mt-0.5 text-sm text-fg-secondary">{item.message}</p>
                <p className="mt-1 text-xs text-fg-muted">{timeAgo(item.createdAt)}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="border-t border-line p-2">
        <Link className="block rounded-lg py-2 text-center text-sm font-medium text-primary hover:bg-surface-hover" to="/notifications">
          {tr("shared.viewAllNotifications")}
        </Link>
      </div>
    </div>
  );
}
