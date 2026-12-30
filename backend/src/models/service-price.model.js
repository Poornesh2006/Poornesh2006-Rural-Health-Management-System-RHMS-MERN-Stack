import mongoose from "mongoose";

/* The clinic's price list, used to fill in bills quickly. */
const servicePriceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: ["consultation", "laboratory", "pharmacy", "vaccination", "procedure", "other"], default: "other" },
    pricePaise: { type: Number, required: true, min: 0 },
    activeStatus: { type: Boolean, default: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

servicePriceSchema.index({ name: 1 }, { unique: true });

export const ServicePrice = mongoose.model("ServicePrice", servicePriceSchema, "service_prices");
