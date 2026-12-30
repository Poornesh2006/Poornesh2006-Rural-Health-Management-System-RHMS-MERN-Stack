import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { FiBell, FiMenu, FiSearch } from "react-icons/fi";
import { ThemeToggle } from "../ui/ThemeToggle";
import { CommandPalette } from "../ui/CommandPalette";
import { ProfileMenu } from "./ProfileMenu";
import { NotificationPanel } from "./NotificationPanel";
import { ConnectivityStatus } from "./ConnectivityStatus";
import { FacilitySwitcher } from "./FacilitySwitcher";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { InstallButton } from "../install/InstallButton";
import { FamilySwitcher } from "../family/FamilySwitcher";
import { useAuth } from "../../context/AuthContext";
import { useDismiss } from "../../hooks/useDismiss";
import { api } from "../../services/api";
import { ROLE_LABELS } from "../../config/navigation";
import { initialsOf, n } from "../../utils/names";

const iconButton =
  "relative inline-flex h-10 w-10 items-center justify-center rounded-lg text-fg-secondary transition-colors hover:bg-surface-hover hover:text-fg";

/**
 * Slim top bar: menu (phones), search, connectivity, facility, language,
 * theme, notifications and the profile menu. Page titles live in each page.
 */
export function Header({ onOpenMobileNav }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const location = useLocation();
  const [openMenu, setOpenMenu] = useState(null); // "notifications" | "profile" | null
  const [searchOpen, setSearchOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const menusRef = useRef(null);
  const closeMenus = useCallback(() => setOpenMenu(null), []);
  useDismiss(menusRef, Boolean(openMenu), closeMenus);

  // Close popovers when navigating.
  useEffect(() => setOpenMenu(null), [location.pathname]);

  // Unread badge on the bell — refreshed every minute.
  useEffect(() => {
    let cancelled = false;
    async function loadUnread() {
      try {
        const response = await api.get("/notifications", { params: { limit: 1 } });
        if (!cancelled) setUnreadCount(response.data?.data?.unreadCount || 0);
      } catch {
        /* the bell simply shows no badge if this fails */
      }
    }
    loadUnread();
    const timer = window.setInterval(loadUnread, 60000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const searchLabel = user?.role === "patient" ? t("header.searchPages") : t("header.searchPlaceholder");
  const roleLabel = t(`roles.${user?.role}`, { defaultValue: ROLE_LABELS[user?.role] || user?.role || "" });

  return (
    <>
      <header className="sticky top-0 z-20 flex h-[var(--topbar-height)] items-center gap-2 border-b border-line bg-surface px-3 sm:px-4 lg:px-6">
        <button aria-label={t("navigation.openMenu")} className={`${iconButton} md:hidden`} onClick={onOpenMobileNav} type="button">
          <FiMenu size={20} />
        </button>

        {/* Search trigger — looks like a field on desktop, an icon on phones */}
        <button
          aria-keyshortcuts="Control+K"
          className="hidden h-10 w-full min-w-0 max-w-md items-center gap-2 rounded-lg border border-line-strong bg-surface-muted px-3 text-left text-sm text-fg-muted transition-colors hover:border-primary sm:flex"
          onClick={() => setSearchOpen(true)}
          type="button"
        >
          <FiSearch aria-hidden="true" size={16} />
          <span className="flex-1 truncate">{searchLabel}</span>
          <kbd aria-hidden="true" className="hidden rounded border border-line bg-surface px-1.5 text-xs text-fg-muted lg:inline">Ctrl K</kbd>
        </button>
        <button aria-label={t("common.search")} className={`${iconButton} sm:hidden`} onClick={() => setSearchOpen(true)} type="button">
          <FiSearch size={20} />
        </button>

        {/* Patient app: whose record you are looking at (you or a family member). */}
        <FamilySwitcher />

        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2" ref={menusRef}>
          <div className="hidden 2xl:block">
            <ConnectivityStatus />
          </div>
          <div className="hidden xl:block">
            <FacilitySwitcher />
          </div>
          <div className="hidden sm:block">
            <LanguageSwitcher compact />
          </div>
          <InstallButton className="max-[359px]:hidden max-sm:border-0 max-sm:bg-transparent" />
          <ThemeToggle />

          <div className="relative">
            <button
              aria-expanded={openMenu === "notifications"}
              aria-haspopup="dialog"
              aria-label={unreadCount ? `${t("common.notifications")} (${unreadCount})` : t("common.notifications")}
              className={iconButton}
              onClick={() => setOpenMenu((current) => (current === "notifications" ? null : "notifications"))}
              type="button"
            >
              <FiBell size={20} />
              {unreadCount ? (
                <span aria-hidden="true" className="absolute right-1 top-1 flex min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-[18px] text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              ) : null}
            </button>
            {openMenu === "notifications" ? (
              <div className="fixed inset-x-3 top-[calc(var(--topbar-height)+0.5rem)] z-30 sm:absolute sm:inset-x-auto sm:right-0 sm:top-12">
                <NotificationPanel onUnreadChange={setUnreadCount} />
              </div>
            ) : null}
          </div>

          <div className="relative">
            <button
              aria-expanded={openMenu === "profile"}
              aria-haspopup="menu"
              aria-label={`${n(user?.fullName) || ""} ${roleLabel}`}
              className="flex h-10 items-center gap-2 rounded-lg px-1 hover:bg-surface-hover sm:px-2"
              onClick={() => setOpenMenu((current) => (current === "profile" ? null : "profile"))}
              type="button"
            >
              <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                {initialsOf(user?.fullName)}
              </span>
              <span className="hidden min-w-0 text-left 2xl:block">
                <span className="block max-w-[10rem] truncate text-sm font-semibold text-fg">{n(user?.fullName)}</span>
                <span className="block text-xs text-fg-muted">{roleLabel}</span>
              </span>
            </button>
            {openMenu === "profile" ? (
              <div className="absolute right-0 top-12 z-30">
                <ProfileMenu onNavigate={closeMenus} />
              </div>
            ) : null}
          </div>
        </div>
      </header>
      <CommandPalette onClose={setSearchOpen} open={searchOpen} />
    </>
  );
}
