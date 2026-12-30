import mongoose from "mongoose";
import { softDeletePlugin } from "./plugins/soft-delete.js";

/*
 * A patient's bill. Amounts are whole paise (₹1 = 100) so sums are exact.
 * Payments are added by staff; each one gets its own receipt number.
 */
const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true },
    patientRef: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
    patientId: { type: String, required: true },
    patientName: { type: String, default: "" },
    visitRef: { type: mongoose.Schema.Types.ObjectId, ref: "Visit", default: null },
    facilityRef: { type: mongoose.Schema.Types.ObjectId, ref: "Facility", default: null },
    items: [
      {
        _id: false,
        description: { type: String, required: true, trim: true },
        quantity: { type: Number, required: true, min: 1 },
        unitPaise: { type: Number, required: true, min: 0 },
        amountPaise: { type: Number, required: true, min: 0 },
      },
    ],
    subtotalPaise: { type: Number, required: true, min: 0 },
    discountPaise: { type: Number, default: 0, min: 0 },
    discountReason: { type: String, default: "" },
    totalPaise: { type: Number, required: true, min: 0 },
    paidPaise: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ["unpaid", "partly_paid", "paid", "cancelled"], default: "unpaid" },
    payments: [
      {
        _id: false,
        receiptNumber: { type: String, required: true },
        amountPaise: { type: Number, required: true, min: 1 },
        method: { type: String, enum: ["cash", "upi", "card", "insurance"], required: true },
        reference: { type: String, default: "" },
        receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        receivedByName: { type: String, default: "" },
        paidAt: { type: Date, default: Date.now },
      },
    ],
    notes: { type: String, default: "" },
    cancelReason: { type: String, default: "" },
    issuedAt: { type: Date, default: Date.now },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    createdByName: { type: String, default: "" },
  },
  { timestamps: true },
);

invoiceSchema.plugin(softDeletePlugin);
invoiceSchema.index({ patientRef: 1, issuedAt: -1 });
invoiceSchema.index({ status: 1, issuedAt: -1 });
invoiceSchema.index({ issuedAt: -1 });
invoiceSchema.index({ visitRef: 1 });

export const Invoice = mongoose.model("Invoice", invoiceSchema, "invoices");
