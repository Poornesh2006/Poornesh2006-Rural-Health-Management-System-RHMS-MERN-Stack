import { useApi } from "../../hooks/useApi";

/** The health centre's name and address under a patient card, from the clinic settings. */
export function ClinicLine() {
  const clinic = useApi("/public/clinic").data?.clinic;
  if (!clinic) return null;
  return (
    <div className="mt-2 border-t border-line pt-2 text-center text-sm">
      <p className="font-semibold text-fg">{clinic.name}</p>
      <p className="text-fg-muted">{clinic.address}</p>
      {clinic.contactPhone ? <p className="text-fg-muted">{clinic.contactPhone}</p> : null}
    </div>
  );
}
