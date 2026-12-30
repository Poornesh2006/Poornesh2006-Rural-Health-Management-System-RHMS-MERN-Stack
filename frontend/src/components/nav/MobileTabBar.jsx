import { useTranslation } from "react-i18next";
import { NavLink } from "react-router-dom";
import { FiMenu } from "react-icons/fi";
import { getMobileTabs } from "../../config/navigation";
import { useAuth } from "../../context/AuthContext";
import { cn } from "../../lib/cn";

/** Tabs have room for one short word: "Visits" rather than "My appointments". */
function shortLabel(t, item) {
  const key = item.to === "/" ? "home" : item.labelKey.split(".").at(-1);
  return t(`navigation.short.${key}`, { defaultValue: t(item.labelKey) });
}

/** Bottom tab bar on phones: the role's 4 most-used screens + "More" (opens the drawer). */
export function MobileTabBar({ onOpenMenu }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const tabs = getMobileTabs(user?.role);

  const itemClass = "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium";

  return (
    <nav
      aria-label={t("navigation.menu")}
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {tabs.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            className={({ isActive }) => cn(itemClass, isActive ? "text-primary" : "text-fg-muted")}
            end={item.to === "/"}
            to={item.to}
          >
            <Icon aria-hidden="true" size={20} />
            <span className="w-full truncate text-center">{shortLabel(t, item)}</span>
          </NavLink>
        );
      })}
      <button className={cn(itemClass, "text-fg-muted")} onClick={onOpenMenu} type="button">
        <FiMenu aria-hidden="true" size={20} />
        <span>{t("navigation.more")}</span>
      </button>
    </nav>
  );
}
