import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { NavLink, useLocation } from "react-router-dom";
import { FiChevronsLeft, FiChevronsRight, FiX } from "react-icons/fi";
import { canAccess, getNavigationForRole, utilityNavigation } from "../../config/navigation";
import { useAuth } from "../../context/AuthContext";
import { LogoMark } from "../ui/Logo";
import { cn } from "../../lib/cn";

/**
 * Left navigation.
 *  - Phones (< md):   slide-in drawer opened from the top bar menu button.
 *  - Tablets (md–lg): narrow icon rail.
 *  - Desktop (lg+):   full sidebar with labels; can be collapsed to the icon rail.
 * Only screens the signed-in role may open are listed.
 */
export function Sidebar({ isCompact, isMobileOpen, onCloseMobile, onToggleCompact }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const sections = getNavigationForRole(user?.role);
  const { pathname } = useLocation();
  const listRef = useRef(null);

  // Long menus: keep the current screen's link in view.
  useEffect(() => {
    listRef.current?.querySelector("[aria-current=page]")?.scrollIntoView({ block: "nearest" });
  }, [pathname]);

  // Labels: always visible in the phone drawer; hidden (but still read by
  // screen readers) on the tablet rail and when collapsed on desktop.
  const labelClass = isCompact ? "md:sr-only" : "md:sr-only lg:not-sr-only";
  const sectionLabelClass = isCompact ? "md:hidden" : "md:hidden lg:block";

  function NavItem({ item }) {
    const Icon = item.icon;
    const label = t(item.labelKey);
    return (
      <NavLink
        className={({ isActive }) =>
          cn(
            "group flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
            isCompact ? "md:justify-center md:px-0" : "md:justify-center md:px-0 lg:justify-start lg:px-3",
            isActive ? "bg-primary-soft text-primary" : "text-fg-secondary hover:bg-surface-hover hover:text-fg",
          )
        }
        end={item.to === "/"}
        onClick={onCloseMobile}
        title={label}
        to={item.to}
      >
        <Icon aria-hidden="true" className="shrink-0" size={18} />
        <span className={cn("truncate", labelClass)}>{label}</span>
      </NavLink>
    );
  }

  return (
    <aside
      aria-label={t("navigation.mainNavigation")}
      className={cn(
        // Phone drawer
        "fixed inset-y-0 left-0 z-40 pb-[env(safe-area-inset-bottom)] flex w-72 max-w-[85vw] flex-col border-r border-line bg-surface transition-transform duration-200",
        isMobileOpen ? "translate-x-0 shadow-float" : "-translate-x-full",
        // Tablet + desktop: in-flow sticky column
        "md:sticky md:top-0 md:z-auto md:h-screen md:max-w-none md:translate-x-0 md:shadow-none",
        isCompact ? "md:w-[var(--sidebar-width-compact)]" : "md:w-[var(--sidebar-width-compact)] lg:w-[var(--sidebar-width)]",
      )}
    >
      {/* Brand */}
      <div className="flex h-[var(--topbar-height)] shrink-0 items-center gap-3 border-b border-line px-4">
        <LogoMark size={36} />
        <div className={cn("min-w-0 flex-1", isCompact ? "md:hidden" : "md:hidden lg:block")}>
          <p className="truncate text-sm font-bold text-fg">RHMS</p>
          <p className="truncate text-xs text-fg-muted">{t("intro.title")}</p>
        </div>
        <button
          aria-label={t("navigation.closeMenu")}
          className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-hover md:hidden"
          onClick={onCloseMobile}
          type="button"
        >
          <FiX size={18} />
        </button>
      </div>

      {/* Main sections */}
      <nav ref={listRef} className="sidebar-scroll flex-1 overflow-y-auto px-3 py-3">
        {sections.map((section, index) => (
          <div key={section.labelKey} className={cn(index > 0 && "mt-4")}>
            <p className={cn("mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-fg-muted", sectionLabelClass)}>
              {t(section.labelKey)}
            </p>
            {index > 0 ? <hr className={cn("mx-2 mb-2 hidden border-line", isCompact ? "md:block" : "md:block lg:hidden")} /> : null}
            <ul className="space-y-0.5">
              {section.children.map((item) => (
                <li key={item.to}>
                  <NavItem item={item} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* Utility links + collapse toggle */}
      <div className="shrink-0 border-t border-line px-3 py-3">
        <ul className="space-y-0.5">
          {utilityNavigation.filter((item) => canAccess(item, user?.role)).map((item) => (
            <li key={item.to}>
              <NavItem item={item} />
            </li>
          ))}
        </ul>
        <button
          aria-label={isCompact ? t("navigation.expandSidebar") : t("navigation.collapseSidebar")}
          className="mt-2 hidden h-9 w-full items-center justify-center gap-2 rounded-lg text-sm text-fg-muted hover:bg-surface-hover hover:text-fg lg:flex"
          onClick={onToggleCompact}
          type="button"
        >
          {isCompact ? <FiChevronsRight aria-hidden="true" size={16} /> : <FiChevronsLeft aria-hidden="true" size={16} />}
          <span className={cn(isCompact && "sr-only")}>{t("navigation.collapseSidebar")}</span>
        </button>
      </div>
    </aside>
  );
}
