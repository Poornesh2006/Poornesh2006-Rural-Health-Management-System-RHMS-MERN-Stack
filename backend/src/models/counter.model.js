import mongoose from "mongoose";

/*
 * Last number given out per sequence and year, e.g.
 * { _id: "RPHC-PAT-2026", value: 184 } → next patient is RPHC-PAT-2026-000185.
 * Only utils/id-generator.js should write here. `_id` is the key, so no extra
 * index is needed.
 */
const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    value: { type: Number, required: true, default: 0 },
  },
  { timestamps: true },
);

export const Counter = mongoose.model("Counter", counterSchema, "counters");
