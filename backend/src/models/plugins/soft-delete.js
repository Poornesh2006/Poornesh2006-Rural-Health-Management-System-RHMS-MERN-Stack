/*
 * Soft delete for records that must never be lost (medical records, people).
 *
 * Adds `deletedAt` / `deletedBy` and hides deleted rows from every normal
 * query (find, count, update, aggregate). Deleting is done with
 *   await Model.softDeleteOne({ _id }, userId)
 * and nothing is erased from the database.
 *
 * To include deleted rows (for audits or restores), either filter on
 * `deletedAt` yourself or pass the query option `{ withDeleted: true }`.
 */
import mongoose from "mongoose";

const QUERY_HOOKS = ["countDocuments", "distinct", "find", "findOne", "findOneAndUpdate", "updateMany", "updateOne"];

function hidesDeleted(query) {
  if (query.getOptions().withDeleted) return false;
  return !Object.prototype.hasOwnProperty.call(query.getFilter(), "deletedAt");
}

export function softDeletePlugin(schema) {
  schema.add({
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  });
  schema.index({ deletedAt: 1 });

  for (const hook of QUERY_HOOKS) {
    schema.pre(hook, function hideDeleted() {
      if (hidesDeleted(this)) this.where({ deletedAt: null });
    });
  }

  schema.pre("aggregate", function hideDeletedInAggregate() {
    if (this.options?.withDeleted) return;
    const first = this.pipeline()[0];
    // $geoNear / $search must stay first; none of these collections use them.
    if (first && (first.$geoNear || first.$search)) return;
    this.pipeline().unshift({ $match: { deletedAt: null } });
  });

  schema.statics.softDeleteOne = function softDeleteOne(filter, userId = null) {
    return this.updateOne({ ...filter, deletedAt: null }, { $set: { deletedAt: new Date(), deletedBy: userId || null } });
  };
}
