import mongoose from "mongoose";
import { DateTime } from "luxon";
import { z } from "zod";
import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { Invoice } from "../models/invoice.model.js";
import { Patient } from "../models/patient.model.js";
import { ServicePrice } from "../models/service-price.model.js";
import { Visit } from "../models/visit.model.js";
import { generateInvoiceNumber, generateReceiptNumber } from "../utils/id-generator.js";
import { escapeRegex } from "../utils/security.js";
import { auditService } from "./audit.service.js";
import { namesService } from "./names.service.js";
import { getClinicInfo } from "./clinic-info.service.js";
import { pdfService } from "./pdf.service.js";
import { messageAboutPayment } from "./record-message.service.js";

/*
 * Bills and payments. Money is counted in whole paise. The app only records
 * payments that staff received; the UPI link opens the patient's own payment
 * app and staff confirm the money arrived before marking the bill as paid.
 */

const MAX_PAISE = 100_000_000; // ₹10 lakh, catches typing mistakes

function httpError(statusCode, message, field) {
  return Object.assign(new Error(message), { statusCode, ...(field ? { errors: [{ field, message }] } : {}) });
}

const rupees = (label) =>
  z.coerce
    .number({ error: `Enter the ${label}` })
    .min(0, `The ${label} can't be negative`)
    .max(MAX_PAISE / 100, `Check the ${label}`)
    .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, "Use at most 2 decimals")
    .transform((value) => Math.round(value * 100));

const priceSchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(120),
  category: z.enum(["consultation", "laboratory", "pharmacy", "vaccination", "procedure", "other"]),
  price: rupees("price"),
  activeStatus: z.boolean().optional().default(true),
});

const invoiceSchema = z.object({
  patientId: z.string().trim().min(1, "Choose a patient"),
  visitId: z.string().trim().optional().default(""),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(2, "Describe the item").max(160),
        quantity: z.coerce.number().int("Use whole numbers").min(1, "At least 1").max(1000),
        price: rupees("price"),
      }),
    )
    .min(1, "Add at least one item")
    .max(50, "A bill can have at most 50 items"),
  discount: rupees("discount").optional().default(0),
  discountReason: z.string().trim().max(160).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
});

const paymentSchema = z.object({
  amount: rupees("amount").refine((value) => value > 0, "Enter the amount received"),
  method: z.enum(["cash", "upi", "card", "insurance"], { error: "Choose how it was paid" }),
  reference: z.string().trim().max(80).optional().default(""),
});

/** Opens any UPI app with the clinic, amount and bill number filled in. */
function upiLink(invoice, clinic) {
  const due = invoice.totalPaise - invoice.paidPaise;
  if (!clinic.upiId || due <= 0 || invoice.status === "cancelled") return "";
  const fields = { pa: clinic.upiId, pn: clinic.name, am: (due / 100).toFixed(2), cu: "INR", tn: invoice.invoiceNumber };
  // Payment apps want spaces as %20, not "+".
  return `upi://pay?${Object.entries(fields).map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join("&")}`;
}

const toView = (invoice, clinic) => ({
  id: String(invoice._id),
  invoiceNumber: invoice.invoiceNumber,
  patientId: invoice.patientId,
  patientName: invoice.patientName,
  items: invoice.items.map((item) => ({ description: item.description, quantity: item.quantity, unit: item.unitPaise / 100, amount: item.amountPaise / 100 })),
  subtotal: invoice.subtotalPaise / 100,
  discount: invoice.discountPaise / 100,
  discountReason: invoice.discountReason,
  total: invoice.totalPaise / 100,
  paid: invoice.paidPaise / 100,
  due: invoice.status === "cancelled" ? 0 : (invoice.totalPaise - invoice.paidPaise) / 100,
  status: invoice.status,
  payments: invoice.payments.map((item) => ({ receiptNumber: item.receiptNumber, amount: item.amountPaise / 100, method: item.method, reference: item.reference, receivedByName: item.receivedByName, paidAt: item.paidAt })),
  notes: invoice.notes,
  cancelReason: invoice.cancelReason,
  issuedAt: invoice.issuedAt,
  createdByName: invoice.createdByName,
  upiLink: upiLink(invoice, clinic),
});

const priceView = (row) => ({ id: String(row._id), name: row.name, category: row.category, price: row.pricePaise / 100, activeStatus: row.activeStatus });

async function findInvoice(id, extra = {}) {
  const invoice = mongoose.isValidObjectId(id) ? await Invoice.findOne({ _id: id, ...extra }) : null;
  if (!invoice) throw httpError(404, "Bill not found");
  return invoice;
}

export const billingService = {
  async listPrices() {
    return (await ServicePrice.find().sort({ category: 1, name: 1 }).lean()).map(priceView);
  },

  async savePrice(id, body, actor) {
    const { price, ...input } = priceSchema.parse(body || {});
    const values = { ...input, pricePaise: price, updatedBy: actor.sub };
    if (await ServicePrice.exists({ name: new RegExp(`^${escapeRegex(input.name)}$`, "i"), _id: { $ne: id || null } })) throw httpError(409, "This name is already in the price list", "name");
    const row = id
      ? await ServicePrice.findOneAndUpdate({ _id: mongoose.isValidObjectId(id) ? id : null }, { $set: values }, { returnDocument: "after" })
      : await ServicePrice.create(values);
    if (!row) throw httpError(404, "Price not found");
    await auditService.record({ actor, action: "price_saved", resourceType: "service_price", resourceId: row.name, metadata: { pricePaise: price } });
    return priceView(row);
  },

  async list(query = {}) {
    const filter = {};
    if (["unpaid", "partly_paid", "paid", "cancelled"].includes(query.status)) filter.status = query.status;
    if (query.status === "due") filter.status = { $in: ["unpaid", "partly_paid"] };
    if (query.patientId) filter.patientId = String(query.patientId);
    const search = String(query.search || "").trim();
    if (search) {
      const text = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ invoiceNumber: text }, { patientName: text }, { patientId: text }];
    }
    const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
    const page = Math.max(Number(query.page) || 1, 1);
    const [rows, total, clinic] = await Promise.all([
      Invoice.find(filter).sort({ issuedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Invoice.countDocuments(filter),
      getClinicInfo(),
    ]);
    return { items: rows.map((row) => toView(row, clinic)), pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
  },

  /** Money received today and this month, and what is still owed. */
  async summary() {
    const now = DateTime.now().setZone(CLINIC_TIMEZONE);
    const received = (from) =>
      Invoice.aggregate([
        { $match: { "payments.paidAt": { $gte: from }, deletedAt: null } },
        { $unwind: "$payments" },
        { $match: { "payments.paidAt": { $gte: from } } },
        { $group: { _id: null, total: { $sum: "$payments.amountPaise" }, count: { $sum: 1 } } },
      ]);
    const [today, month, due] = await Promise.all([
      received(now.startOf("day").toJSDate()),
      received(now.startOf("month").toJSDate()),
      Invoice.aggregate([
        { $match: { status: { $in: ["unpaid", "partly_paid"] }, deletedAt: null } },
        { $group: { _id: null, total: { $sum: { $subtract: ["$totalPaise", "$paidPaise"] } }, count: { $sum: 1 } } },
      ]),
    ]);
    return {
      today: (today[0]?.total || 0) / 100,
      paymentsToday: today[0]?.count || 0,
      month: (month[0]?.total || 0) / 100,
      due: (due[0]?.total || 0) / 100,
      billsDue: due[0]?.count || 0,
    };
  },

  async create(body, actor, tenant) {
    const input = invoiceSchema.parse(body || {});
    const patient = await Patient.findOne({ patientId: input.patientId }).lean();
    if (!patient) throw httpError(404, "Patient not found", "patientId");
    const visit = input.visitId ? await Visit.findOne({ visitId: input.visitId, patientRef: patient._id }, "_id").lean() : null;
    if (input.visitId && !visit) throw httpError(404, "Visit not found", "visitId");

    const items = input.items.map(({ description, quantity, price }) => ({ description, quantity, unitPaise: price, amountPaise: price * quantity }));
    const subtotalPaise = items.reduce((sum, item) => sum + item.amountPaise, 0);
    if (subtotalPaise > MAX_PAISE) throw httpError(400, "The total is too high. Check the prices.", "items");
    if (input.discount > subtotalPaise) throw httpError(400, "The discount is more than the bill", "discount");
    const totalPaise = subtotalPaise - input.discount;

    const invoice = await Invoice.create({
      invoiceNumber: await generateInvoiceNumber(),
      patientRef: patient._id,
      patientId: patient.patientId,
      patientName: patient.fullName,
      visitRef: visit?._id || null,
      facilityRef: tenant?.facilityId || null,
      items,
      subtotalPaise,
      discountPaise: input.discount,
      discountReason: input.discountReason,
      totalPaise,
      status: totalPaise === 0 ? "paid" : "unpaid", // fully free care needs no payment
      notes: input.notes,
      createdBy: actor.sub,
      createdByName: actor.fullName,
    });
    await auditService.record({ actor, action: "bill_created", resourceType: "invoice", resourceId: invoice.invoiceNumber, metadata: { totalPaise } });
    return toView(invoice, await getClinicInfo());
  },

  async get(id) {
    return toView(await findInvoice(id), await getClinicInfo());
  },

  async addPayment(id, body, actor) {
    const input = paymentSchema.parse(body || {});
    const current = await findInvoice(id);
    if (current.status === "cancelled") throw httpError(409, "This bill was cancelled");
    if (current.status === "paid") throw httpError(409, "This bill is already paid");
    const due = current.totalPaise - current.paidPaise;
    if (input.amount > due) throw httpError(400, `Only ₹${(due / 100).toFixed(2)} is still due`, "amount");

    const payment = {
      receiptNumber: await generateReceiptNumber(),
      amountPaise: input.amount,
      method: input.method,
      reference: input.reference,
      receivedBy: actor.sub,
      receivedByName: actor.fullName,
      paidAt: new Date(),
    };
    // Matching the old paid amount stops two people recording the same payment at once.
    const invoice = await Invoice.findOneAndUpdate(
      { _id: current._id, paidPaise: current.paidPaise, status: current.status },
      { $push: { payments: payment }, $inc: { paidPaise: input.amount }, $set: { status: input.amount === due ? "paid" : "partly_paid" } },
      { returnDocument: "after" },
    );
    if (!invoice) throw httpError(409, "This bill just changed. Open it again and check the amount due.");
    await auditService.record({ actor, action: "payment_recorded", resourceType: "invoice", resourceId: invoice.invoiceNumber, metadata: { receiptNumber: payment.receiptNumber, amountPaise: input.amount, method: input.method } });
    await messageAboutPayment(invoice, payment);
    return toView(invoice, await getClinicInfo());
  },

  async cancel(id, body, actor) {
    const { reason } = z.object({ reason: z.string({ error: "Say why" }).trim().min(3, "Say why the bill is cancelled").max(200) }).parse(body || {});
    const current = await findInvoice(id);
    if (current.paidPaise > 0) throw httpError(409, "A bill with payments can't be cancelled");
    const invoice = await Invoice.findOneAndUpdate({ _id: current._id, paidPaise: 0, status: { $ne: "cancelled" } }, { $set: { status: "cancelled", cancelReason: reason } }, { returnDocument: "after" });
    if (!invoice) throw httpError(409, "This bill can't be cancelled");
    await auditService.record({ actor, action: "bill_cancelled", resourceType: "invoice", resourceId: invoice.invoiceNumber, metadata: { reason } });
    return toView(invoice, await getClinicInfo());
  },

  async pdf(id, patientRef = null, language = "en") {
    const invoice = await findInvoice(id, patientRef ? { patientRef } : {});
    const patientName = await namesService.inLanguage(language, invoice.patientName);
    return { buffer: await pdfService.receipt({ ...invoice.toObject(), patientName }), fileName: `${invoice.invoiceNumber}.pdf` };
  },

  /** The patient app: their own bills, newest first. */
  async listForPatient(patientRef) {
    const [rows, clinic] = await Promise.all([Invoice.find({ patientRef, status: { $ne: "cancelled" } }).sort({ issuedAt: -1 }).limit(100).lean(), getClinicInfo()]);
    return rows.map((row) => {
      const { notes: _notes, createdByName: _createdBy, ...view } = toView(row, clinic);
      return view;
    });
  },
};
