import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { tr } from "../../i18n";

export function DoctorAvailabilityPanel({ doctors = [] }) {
  return (
    <Card>
      <CardHeader
        action={
          <Link to="/doctors">
            <Button size="sm" type="button" variant="secondary">
              {tr("staffDash.doctorDashboard")}
            </Button>
          </Link>
        }
        eyebrow={tr("staffDash.clinicianCoverage")}
        title={tr("staffDash.doctorAvailabilityRoomAllocation")}
      />
      <CardContent className="space-y-3">
        {doctors.length ? doctors.map((doctor) => (
          <div key={doctor.id} className="rounded-xl border border-[var(--color-border)] p-4">
            <h4 className="font-semibold text-[var(--color-foreground)]">{doctor.name}</h4>
            <p className="mt-1 text-sm text-[var(--color-foreground-muted)]">{doctor.specialty}</p>
            <p className="mt-2 text-sm font-medium text-[var(--color-brand)]">{doctor.availability}</p>
          </div>
        )) : (
          <p className="text-sm text-[var(--color-foreground-muted)]">{tr("staffDash.noActiveDoctorsAvailable")}</p>
        )}
      </CardContent>
    </Card>
  );
}
