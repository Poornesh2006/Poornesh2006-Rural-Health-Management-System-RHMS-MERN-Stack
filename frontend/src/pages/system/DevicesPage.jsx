import { useEffect, useState } from "react";
import { api, saving } from "../../services/api";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { tr } from "../../i18n";

export function DevicesPage() {
  const [devices, setDevices] = useState([]);
  const [form, setForm] = useState({ deviceId: "", name: "", deviceType: "tablet", platform: "web", appVersion: "1.0.0" });

  async function loadDevices() {
    const response = await api.get("/platform/devices");
    setDevices(response.data.data);
  }

  useEffect(() => {
    loadDevices().catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={getBreadcrumbs("/devices")}
        description={tr("systemPages.registerObserveRevokeTrusted")}
        eyebrow={tr("systemPages.devices")}
        title={tr("systemPages.deviceManagement")}
      />

      <Card>
        <CardHeader eyebrow={tr("systemPages.register")} title={tr("systemPages.addDevice")} />
        <CardContent>
          <form className="grid gap-4 md:grid-cols-2" onSubmit={async (event) => {
            event.preventDefault();
            await saving.post("/platform/devices", form);
            setForm({ deviceId: "", name: "", deviceType: "tablet", platform: "web", appVersion: "1.0.0" });
            await loadDevices();
          }}>
            <Input label={tr("systemPages.deviceId")} onChange={(event) => setForm((current) => ({ ...current, deviceId: event.target.value }))} value={form.deviceId} />
            <Input label={tr("systemPages.name")} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} value={form.name} />
            <Input label={tr("systemPages.type")} onChange={(event) => setForm((current) => ({ ...current, deviceType: event.target.value }))} value={form.deviceType} />
            <Input label={tr("systemPages.platform")} onChange={(event) => setForm((current) => ({ ...current, platform: event.target.value }))} value={form.platform} />
            <div className="md:col-span-2">
              <Button size="lg" type="submit">{tr("systemPages.registerDevice")}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader eyebrow={tr("systemPages.inventory")} title={tr("systemPages.trustedDevices")} />
        <CardContent className="space-y-3">
          {devices.map((item) => (
            <div key={item._id} className="rounded-2xl border border-[var(--color-border)] p-4">
              <p className="font-semibold text-[var(--color-foreground)]">{item.name}</p>
              <p className="text-sm text-[var(--color-foreground-muted)]">{item.deviceId} • {item.deviceType} • {item.platform}</p>
              <div className="mt-3">
                {item.trustedStatus ? <Button onClick={async () => { await saving.post(`/platform/devices/${item.deviceId}/revoke`); await loadDevices(); }} size="sm" type="button" variant="danger">{tr("systemPages.revoke")}</Button> : null}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
