import mongoose from "mongoose";

/* What a patient thought of one visit. One answer per visit. */
const visitFeedbackSchema = new mongoose.Schema(
  {
    visitRef: { type: mongoose.Schema.Types.ObjectId, ref: "Visit", required: true },
    patientRef: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
    doctorRef: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    doctorName: { type: String, default: "" },
    visitDate: { type: Date, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    /** Things that went well or badly: "waiting_time", "staff", "explanation", "cleanliness". */
    topics: [{ type: String }],
    comment: { type: String, default: "", trim: true },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

visitFeedbackSchema.index({ visitRef: 1 }, { unique: true });
visitFeedbackSchema.index({ createdAt: -1 });
visitFeedbackSchema.index({ doctorRef: 1, createdAt: -1 });

export const VisitFeedback = mongoose.model("VisitFeedback", visitFeedbackSchema, "visit_feedback");
