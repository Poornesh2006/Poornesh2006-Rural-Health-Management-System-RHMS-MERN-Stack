import { useTranslation } from "react-i18next";
import { FiWifiOff } from "react-icons/fi";
import { useConnectivity } from "../../context/ConnectivityContext";

/** A strip across the top on every screen size while there is no internet. */
export function OfflineNotice() {
  const { t } = useTranslation();
  const { isOnline } = useConnectivity();
  if (isOnline) return null;
  return (
    <p className="flex items-center justify-center gap-2 bg-warning-soft px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] text-center text-sm font-medium text-warning" role="status">
      <FiWifiOff aria-hidden="true" className="shrink-0" /> {t("common.offlineNotice")}
    </p>
  );
}
