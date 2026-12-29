import { useEffect, useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { tr } from "../../i18n";

/** Lets staff with access to several PHCs switch the active facility. Hidden otherwise. */
export function FacilitySwitcher() {
  const { user } = useAuth();
  const [facilities, setFacilities] = useState([]);
  const [value, setValue] = useState(window.localStorage.getItem("rhms-active-facility-id") || "");

  useEffect(() => {
    async function loadContext() {
      try {
        const response = await api.get("/platform/context");
        setFacilities(response.data.data.allowedFacilities || []);
      } catch {
        setFacilities([]);
      }
    }

    if (user && user.role !== "patient") {
      loadContext();
    }
  }, [user]);

  if (!user || facilities.length <= 1) {
    return null;
  }

  return (
    <label className="flex items-center gap-2 text-sm text-fg-secondary">
      <span>{tr("systemPages.facility")}</span>
      <select
        className="h-9 max-w-[12rem] rounded-lg border border-line-strong bg-surface px-2 text-sm text-fg"
        onChange={async (event) => {
          const facilityId = event.target.value;
          setValue(facilityId);
          window.localStorage.setItem("rhms-active-facility-id", facilityId);
          await api.post("/platform/switch-facility", { facilityId });
          window.location.reload();
        }}
        value={value}
      >
        {facilities.map((facility) => (
          <option key={facility._id} value={facility._id}>
            {facility.name}
          </option>
        ))}
      </select>
    </label>
  );
}
