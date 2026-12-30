import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { api, saving } from "../../services/api";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { DataTable } from "../../components/ui/DataTable";
import { Input } from "../../components/ui/Input";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatCard } from "../../components/ui/StatCard";
import { Tabs } from "../../components/ui/Tabs";
import { getBreadcrumbs } from "../../utils/breadcrumbs";
import { currentLocale, tr, codeLabel } from "../../i18n";
import { n } from "../../utils/names";
import { useTranslation } from "react-i18next";

function MedicineForm({ onCreated }) {
  const [form, setForm] = useState({
    genericName: "",
    brandName: "",
    category: "General",
    dosageForm: "tablet",
    strength: "",
    unit: "tablet",
    manufacturer: "",
    minimumStockLevel: 10,
    reorderLevel: 20,
  });

  async function handleSubmit(event) {
    event.preventDefault();
    await saving.post("/pharmacy/medicines", form);
    setForm({
      genericName: "",
      brandName: "",
      category: "General",
      dosageForm: "tablet",
      strength: "",
      unit: "tablet",
      manufacturer: "",
      minimumStockLevel: 10,
      reorderLevel: 20,
    });
    await onCreated();
  }

  return (
    <Card>
      <CardHeader eyebrow={tr("pharmacyPage.masterData")} title={tr("pharmacyPage.addMedicine")} />
      <CardContent>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
          <Input label={tr("pharmacyPage.genericName")} onChange={(event) => setForm((current) => ({ ...current, genericName: event.target.value }))} value={form.genericName} />
          <Input label={tr("pharmacyPage.brandName")} onChange={(event) => setForm((current) => ({ ...current, brandName: event.target.value }))} value={form.brandName} />
          <Input label={tr("pharmacyPage.category")} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))} value={form.category} />
          <Input label={tr("pharmacyPage.strength")} onChange={(event) => setForm((current) => ({ ...current, strength: event.target.value }))} value={form.strength} />
          <Input label={tr("pharmacyPage.manufacturer")} onChange={(event) => setForm((current) => ({ ...current, manufacturer: event.target.value }))} value={form.manufacturer} />
          <div className="grid grid-cols-2 gap-3">
            <Input label={tr("pharmacyPage.minStock")} onChange={(event) => setForm((current) => ({ ...current, minimumStockLevel: Number(event.target.value) }))} type="number" value={form.minimumStockLevel} />
            <Input label={tr("pharmacyPage.reorder")} onChange={(event) => setForm((current) => ({ ...current, reorderLevel: Number(event.target.value) }))} type="number" value={form.reorderLevel} />
          </div>
          <div className="md:col-span-2">
            <Button size="lg" type="submit">{tr("pharmacyPage.createMedicine")}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function StockReceiptForm({ medicines, onReceived }) {
  const [form, setForm] = useState({
    medicineId: "",
    batchNumber: "",
    expiryDate: "",
    unitCost: 0,
    receivedQuantity: 0,
    storageLocation: "Main Pharmacy Shelf",
    purchaseReference: "",
  });

  async function handleSubmit(event) {
    event.preventDefault();
    await saving.post("/pharmacy/stock/receive", form);
    setForm({
      medicineId: "",
      batchNumber: "",
      expiryDate: "",
      unitCost: 0,
      receivedQuantity: 0,
      storageLocation: "Main Pharmacy Shelf",
      purchaseReference: "",
    });
    await onReceived();
  }

  return (
    <Card>
      <CardHeader eyebrow={tr("pharmacyPage.inventory")} title={tr("pharmacyPage.receiveStock")} />
      <CardContent>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("pharmacyPage.medicine")}</span>
            <select
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm"
              onChange={(event) => setForm((current) => ({ ...current, medicineId: event.target.value }))}
              value={form.medicineId}
            >
              <option value="">{tr("pharmacyPage.selectMedicine")}</option>
              {medicines.map((medicine) => (
                <option key={medicine._id} value={medicine._id}>{medicine.genericName}</option>
              ))}
            </select>
          </label>
          <Input label={tr("pharmacyPage.batchNumber")} onChange={(event) => setForm((current) => ({ ...current, batchNumber: event.target.value }))} value={form.batchNumber} />
          <Input label={tr("pharmacyPage.expiryDate")} onChange={(event) => setForm((current) => ({ ...current, expiryDate: event.target.value }))} type="date" value={form.expiryDate} />
          <Input label={tr("pharmacyPage.unitCost")} onChange={(event) => setForm((current) => ({ ...current, unitCost: Number(event.target.value) }))} type="number" value={form.unitCost} />
          <Input label={tr("pharmacyPage.receivedQuantity")} onChange={(event) => setForm((current) => ({ ...current, receivedQuantity: Number(event.target.value) }))} type="number" value={form.receivedQuantity} />
          <Input label={tr("pharmacyPage.reference")} onChange={(event) => setForm((current) => ({ ...current, purchaseReference: event.target.value }))} value={form.purchaseReference} />
          <div className="md:col-span-2">
            <Button size="lg" type="submit">{tr("pharmacyPage.receiveStock")}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function DispenseWorkspace({ prescription, onDispensed }) {
  const [availability, setAvailability] = useState({});
  const [dispenseItems, setDispenseItems] = useState([]);

  useEffect(() => {
    async function loadAvailability() {
      if (!prescription) {
        setAvailability({});
        setDispenseItems([]);
        return;
      }

      const nextAvailability = {};
      const nextItems = [];
      for (const [index, item] of prescription.items.entries()) {
        if (!item.medicineRef) {
          nextAvailability[index] = { totalAvailable: 0, recommendedBatch: null, batches: [] };
          nextItems.push({ itemIndex: index, batchId: "", dispensedQuantity: 0, markOutOfStock: true });
          continue;
        }
        const response = await api.get(`/pharmacy/medicines/${item.medicineRef}/availability`);
        nextAvailability[index] = response.data.data;
        nextItems.push({
          itemIndex: index,
          batchId: response.data.data.recommendedBatch?._id || "",
          dispensedQuantity: Math.max(item.quantity - (item.dispensedQuantity || 0), 0),
          markOutOfStock: response.data.data.totalAvailable <= 0,
        });
      }
      setAvailability(nextAvailability);
      setDispenseItems(nextItems);
    }

    loadAvailability();
  }, [prescription]);

  if (!prescription) {
    return (
      <Card>
        <CardHeader eyebrow={tr("pharmacyPage.dispensing")} title={tr("pharmacyPage.prescriptionWorkspace")} />
        <CardContent>
          <p className="text-sm text-[var(--color-foreground-muted)]">{tr("pharmacyPage.selectPendingPrescriptionDispense")}</p>
        </CardContent>
      </Card>
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    await saving.post(`/pharmacy/prescriptions/${prescription._id}/dispense`, {
      items: dispenseItems,
      notes: "Dispensed from pharmacy workspace",
      partialDispensingReason: dispenseItems.some((item) => item.markOutOfStock || item.dispensedQuantity === 0) ? tr("pharmacyPage.partialDispensingDueStock") /* stored record, kept in English */ : "",
    });
    await onDispensed();
  }

  return (
    <Card>
      <CardHeader
        description={`${n(prescription.patientName) || ""} ${prescription.patientId} • ${n(prescription.doctorName) || tr("pharmacyPage.doctorAssigned")}`}
        eyebrow={prescription.prescriptionNumber}
        title={tr("pharmacyPage.dispensePrescription")}
      />
      <CardContent>
        <form className="space-y-4" onSubmit={handleSubmit}>
          {prescription.items.map((item, index) => (
            <div key={`${prescription._id}-${index}`} className="rounded-xl border border-[var(--color-border)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-[var(--color-foreground)]">{item.name}</h3>
                  <p className="mt-1 text-sm text-[var(--color-foreground-muted)]">
                    {item.strength || tr("pharmacyPage.strengthPending")} • {tr("pharmacyPage.quantityLeft", { quantity: item.quantity, left: Math.max(item.quantity - (item.dispensedQuantity || 0), 0) })}
                  </p>
                  <p className="mt-1 text-sm text-[var(--color-foreground-muted)]">{tr("pharmacyPage.available")}: {availability[index]?.totalAvailable || 0}</p>
                </div>
                <Badge tone={availability[index]?.totalAvailable > 0 ? "success" : "danger"}>
                  {availability[index]?.recommendedBatch ? `FEFO ${availability[index].recommendedBatch.batchNumber}` : tr("pharmacyPage.noValidBatch")}
                </Badge>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-[var(--color-foreground)]">{tr("pharmacyPage.batch")}</span>
                  <select
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-strong)] px-4 py-3 text-sm"
                    onChange={(event) => setDispenseItems((current) => current.map((entry) => entry.itemIndex === index ? { ...entry, batchId: event.target.value, markOutOfStock: false } : entry))}
                    value={dispenseItems.find((entry) => entry.itemIndex === index)?.batchId || ""}
                  >
                    <option value="">{tr("pharmacyPage.selectBatch")}</option>
                    {(availability[index]?.batches || []).map((batch) => (
                      <option key={batch._id} value={batch._id}>
                        {batch.batchNumber} • exp {new Date(batch.expiryDate).toLocaleDateString(currentLocale())}
                      </option>
                    ))}
                  </select>
                </label>
                <Input
                  label={tr("pharmacyPage.dispenseQty")}
                  onChange={(event) => setDispenseItems((current) => current.map((entry) => entry.itemIndex === index ? { ...entry, dispensedQuantity: Number(event.target.value), markOutOfStock: Number(event.target.value) === 0 } : entry))}
                  type="number"
                  value={dispenseItems.find((entry) => entry.itemIndex === index)?.dispensedQuantity ?? 0}
                />
                <label className="mt-8 flex items-center gap-3 text-sm text-[var(--color-foreground-muted)]">
                  <input
                    checked={Boolean(dispenseItems.find((entry) => entry.itemIndex === index)?.markOutOfStock)}
                    onChange={(event) => setDispenseItems((current) => current.map((entry) => entry.itemIndex === index ? { ...entry, markOutOfStock: event.target.checked, dispensedQuantity: event.target.checked ? 0 : entry.dispensedQuantity } : entry))}
                    type="checkbox"
                  />
                  {tr("pharmacyPage.markOutStock")}
                </label>
              </div>
            </div>
          ))}
          <Button size="lg" type="submit">{tr("pharmacyPage.confirmDispensing")}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function PharmacyPage() {
  useTranslation(); // draws again when Tamil names arrive
  const location = useLocation();
  const [tab, setTab] = useState("dispensing");
  const [search, setSearch] = useState("");
  const [medicines, setMedicines] = useState([]);
  const [pendingPrescriptions, setPendingPrescriptions] = useState([]);
  const [stats, setStats] = useState(null);
  const [lowStock, setLowStock] = useState([]);
  const [expiryAlerts, setExpiryAlerts] = useState([]);
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState("");

  async function loadAll() {
    const [medicinesResponse, prescriptionsResponse, statsResponse, lowResponse, expiryResponse] = await Promise.all([
      api.get("/pharmacy/medicines", { params: { search } }),
      api.get("/pharmacy/prescriptions/pending"),
      api.get("/pharmacy/stats/daily"),
      api.get("/pharmacy/stock/alerts/low"),
      api.get("/pharmacy/stock/alerts/expiry"),
    ]);
    setMedicines(medicinesResponse.data.data.items);
    setPendingPrescriptions(prescriptionsResponse.data.data);
    setStats(statsResponse.data.data);
    setLowStock(lowResponse.data.data);
    setExpiryAlerts(expiryResponse.data.data);
  }

  useEffect(() => {
    loadAll();
  }, [search]);

  const selectedPrescription = useMemo(
    () => pendingPrescriptions.find((item) => item._id === selectedPrescriptionId) || pendingPrescriptions[0] || null,
    [pendingPrescriptions, selectedPrescriptionId],
  );

  const statCards = stats
    ? [
        { get label() { return tr("pharmacyPage.pending"); }, value: String(stats.pendingPrescriptions), get detail() { return tr("pharmacyPage.waitingPharmacist"); }, accent: "linear-gradient(135deg,#2E7D32,#6bd388)" },
        { get label() { return tr("pharmacyPage.dispensedToday"); }, value: String(stats.dispensedToday), get detail() { return tr("pharmacyPage.closedToday"); }, accent: "linear-gradient(135deg,#00879a,#6bd8e2)" },
        { get label() { return tr("pharmacyPage.lowStock"); }, value: String(stats.lowStockCount), get detail() { return tr("pharmacyPage.needsReorder"); }, accent: "linear-gradient(135deg,#d89812,#f7d27d)" },
        { get label() { return tr("pharmacyPage.expiryAlerts"); }, value: String(stats.expiryAlertCount), get detail() { return tr("pharmacyPage.batchesRisk"); }, accent: "linear-gradient(135deg,#c83f3f,#f6a09e)" },
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={getBreadcrumbs(location.pathname)}
        description={tr("pharmacyPage.medicineInventoryStockMovement")}
        eyebrow={tr("pharmacyPage.pharmacy")}
        title={tr("pharmacyPage.pharmacyOperations")}
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {statCards.map((item) => (
          <StatCard accent={item.accent} detail={item.detail} key={item.label} label={item.label} value={item.value} />
        ))}
      </section>

      <Tabs
        items={[
          { get label() { return tr("pharmacyPage.dispensing"); }, value: "dispensing" },
          { get label() { return tr("pharmacyPage.medicines"); }, value: "medicines" },
          { get label() { return tr("pharmacyPage.addStock"); }, value: "dashboard" },
          { get label() { return tr("pharmacyPage.alerts"); }, value: "alerts" },
        ]}
        onChange={setTab}
        value={tab}
      />

      {tab === "dashboard" ? (
        <section className="grid gap-6 xl:grid-cols-2">
          <MedicineForm onCreated={loadAll} />
          <StockReceiptForm medicines={medicines} onReceived={loadAll} />
        </section>
      ) : null}

      {tab === "medicines" ? (
        <Card>
          <CardHeader eyebrow={tr("pharmacyPage.inventoryList")} title={tr("pharmacyPage.medicineMasterAvailability")} />
          <CardContent className="space-y-4">
            <Input label={tr("pharmacyPage.searchMedicines")} onChange={(event) => setSearch(event.target.value)} value={search} />
            <DataTable
              columns={[
                { key: "medicineCode", get label() { return tr("pharmacyPage.code"); } },
                { key: "genericName", get label() { return tr("pharmacyPage.generic"); } },
                { key: "brandName", get label() { return tr("pharmacyPage.brand"); } },
                { key: "category", get label() { return tr("pharmacyPage.category"); } },
                { key: "strength", get label() { return tr("pharmacyPage.strength"); } },
                { key: "activeStatus", get label() { return tr("pharmacyPage.status"); }, render: (value) => <Badge tone={value ? "success" : "danger"}>{codeLabel(value ? "active" : "inactive")}</Badge> },
              ]}
              rows={medicines}
            />
          </CardContent>
        </Card>
      ) : null}

      {tab === "dispensing" ? (
        <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <Card>
            <CardHeader eyebrow={tr("pharmacyPage.queue")} title={tr("pharmacyPage.pendingPrescriptions")} />
            <CardContent className="space-y-3">
              {pendingPrescriptions.length ? null : <p className="text-sm text-fg-muted">{tr("pharmacyPage.nonePending")}</p>}
              {pendingPrescriptions.map((prescription) => (
                <button
                  className={`block w-full rounded-xl border p-4 text-left ${
                    selectedPrescription?._id === prescription._id
                      ? "border-[var(--color-brand)] bg-[var(--color-surface-elevated)]"
                      : "border-[var(--color-border)]"
                  }`}
                  key={prescription._id}
                  onClick={() => setSelectedPrescriptionId(prescription._id)}
                  type="button"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-[var(--color-foreground-muted)]">{prescription.prescriptionNumber}</p>
                      <h3 className="mt-1 font-semibold text-[var(--color-foreground)]">{n(prescription.patientName) || prescription.patientId}</h3>
                      <p className="mt-1 text-sm text-[var(--color-foreground-muted)]">{n(prescription.doctorName) || tr("pharmacyPage.doctorAssigned")}</p>
                    </div>
                    <Badge tone={prescription.status === "partially_dispensed" ? "warning" : "info"}>{codeLabel(prescription.status)}</Badge>
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>
          <DispenseWorkspace onDispensed={loadAll} prescription={selectedPrescription} />
        </section>
      ) : null}

      {tab === "alerts" ? (
        <section className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader eyebrow={tr("pharmacyPage.lowStock")} title={tr("pharmacyPage.medicinesRequiringAttention")} />
            <CardContent>
              <DataTable
                columns={[
                  { key: "genericName", get label() { return tr("pharmacyPage.medicine"); } },
                  { key: "totalAvailable", get label() { return tr("pharmacyPage.available"); } },
                  { key: "reorderLevel", get label() { return tr("pharmacyPage.reorder"); } },
                ]}
                rows={lowStock}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader eyebrow={tr("pharmacyPage.expiry")} title={tr("pharmacyPage.batchExpiryAlerts")} />
            <CardContent>
              <DataTable
                columns={[
                  { key: "batchNumber", get label() { return tr("pharmacyPage.batch"); } },
                  { key: "risk", get label() { return tr("pharmacyPage.risk"); }, render: (value) => <Badge tone={String(value).includes("7") || value === "expired" ? "danger" : "warning"}>{codeLabel(value)}</Badge> },
                  { key: "expiryDate", get label() { return tr("pharmacyPage.expiry"); }, render: (value) => new Date(value).toLocaleDateString(currentLocale()) },
                ]}
                rows={expiryAlerts}
              />
            </CardContent>
          </Card>
        </section>
      ) : null}
    </div>
  );
}
