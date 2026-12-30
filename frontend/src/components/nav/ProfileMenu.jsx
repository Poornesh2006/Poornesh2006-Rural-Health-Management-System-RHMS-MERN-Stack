import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { FiHelpCircle, FiLogOut, FiSettings } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import { ROLE_LABELS } from "../../config/navigation";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ConnectivityStatus } from "./ConnectivityStatus";
import { FacilitySwitcher } from "./FacilitySwitcher";
import { n } from "../../utils/names";

const itemClass = "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-fg hover:bg-surface-hover";

/** Account menu: who is signed in, quick links, and sign out. */
export function ProfileMenu({ onNavigate }) {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const roleLabel = t(`roles.${user?.role}`, { defaultValue: ROLE_LABELS[user?.role] || user?.role || "" });

  return (
    <div className="w-72 rounded-xl border border-line bg-surface p-2 shadow-float" role="menu">
      <div className="border-b border-line px-3 pb-3 pt-2">
        <p className="truncate font-semibold text-fg">{n(user?.fullName)}</p>
        <p className="truncate text-sm text-fg-muted">{user?.email}</p>
        <p className="mt-1 text-xs font-medium text-primary">{roleLabel}</p>
      </div>

      {/* Controls hidden from the top bar on small screens appear here instead. */}
      <div className="space-y-2 border-b border-line px-3 py-3 sm:hidden">
        <LanguageSwitcher />
      </div>
      <div className="space-y-2 border-b border-line px-3 py-3 2xl:hidden">
        <ConnectivityStatus />
      </div>
      <div className="border-b border-line px-3 py-3 empty:hidden xl:hidden">
        <FacilitySwitcher />
      </div>

      <div className="pt-2">
        <Link className={itemClass} onClick={onNavigate} role="menuitem" to="/settings">
          <FiSettings aria-hidden="true" size={16} />
          {t("common.profileSettings")}
        </Link>
        <Link className={itemClass} onClick={onNavigate} role="menuitem" to="/help">
          <FiHelpCircle aria-hidden="true" size={16} />
          {t("common.helpCenter")}
        </Link>
        <button className={`${itemClass} text-danger`} onClick={logout} role="menuitem" type="button">
          <FiLogOut aria-hidden="true" size={16} />
          {t("common.signOut")}
        </button>
      </div>
    </div>
  );
}
