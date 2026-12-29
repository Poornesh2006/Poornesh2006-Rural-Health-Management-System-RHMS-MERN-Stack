import mongoose from "mongoose";
import { softDeletePlugin } from "./plugins/soft-delete.js";
import { FAMILY_LINK_STATUSES, FAMILY_RELATIONS } from "../constants/family.js";

/*
 * One "manager → member" permission. A manager can only ever see a member
 * while there is an ACTIVE link between them; every other state gives no access.
 */
const familyLinkSchema = new mongoose.Schema(
  {
    managerUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    managerPatient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
    memberPatient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true, index: true },
    relation: { type: String, enum: FAMILY_RELATIONS, default: "other" },
    /** What the manager calls them, e.g. "Amma". Shown in reminders. */
    nickname: { type: String, trim: true, default: "" },
    status: { type: String, enum: FAMILY_LINK_STATUSES, default: "pending", index: true },
    /** "created" = the manager registered this person; "linked" = an existing clinic patient. */
    origin: { type: String, enum: ["created", "linked"], required: true },
    /** Send the member's reminders to the manager too. */
    notifyManager: { type: Boolean, default: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    approvedByRole: { type: String, default: "" },
    approvedAt: { type: Date, default: null },
    endedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    endedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Only one open (pending/active) link per manager and member.
familyLinkSchema.index(
  { managerUser: 1, memberPatient: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ["pending", "active"] } } },
);

familyLinkSchema.plugin(softDeletePlugin);

export const FamilyLink = mongoose.model("FamilyLink", familyLinkSchema);
