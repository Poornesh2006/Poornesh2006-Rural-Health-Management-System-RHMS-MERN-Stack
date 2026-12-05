import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { FiArrowRight } from "react-icons/fi";
import { getQuickActions } from "../../config/navigation";
import { useAuth } from "../../context/AuthContext";
import { Card, CardContent, CardHeader } from "../ui/Card";
import { tr } from "../../i18n";

/** The 4 shortcuts that matter most for the signed-in role. */
export function QuickActions() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const actions = getQuickActions(user?.role);

  if (!actions.length) return null;

  return (
    <Card>
      <CardHeader title={tr("staffDash.quickActions")} />
      <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.to}
              className="group flex items-center gap-3 rounded-lg border border-line px-3 py-3 text-sm font-medium text-fg transition-colors hover:border-primary hover:bg-primary-soft"
              to={action.to}
            >
              <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Icon size={18} />
              </span>
              <span className="flex-1">{t(action.labelKey)}</span>
              <FiArrowRight aria-hidden="true" className="text-fg-muted group-hover:text-primary" size={16} />
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
