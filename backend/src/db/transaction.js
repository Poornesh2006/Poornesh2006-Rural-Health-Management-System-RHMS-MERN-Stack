import mongoose from "mongoose";
import { logger } from "../config/logger.js";

/*
 * Several writes that belong together. On MongoDB Atlas (always a replica
 * set) they run in a transaction: all or nothing. A plain MongoDB on a
 * developer's computer has no transactions, so there the writes simply run
 * one after the other and `session` is null.
 */
let supported;

async function supportsTransactions() {
  if (supported === undefined) {
    const info = await mongoose.connection.db.admin().command({ hello: 1 });
    supported = Boolean(info.setName) || info.msg === "isdbgrid";
    if (!supported) logger.warn("This MongoDB has no transactions (not a replica set). Fine for development; use MongoDB Atlas for a live clinic.");
  }
  return supported;
}

/** Usage: const work = await beginWork(); … { session: work.session } …; await work.commit(); */
export async function beginWork() {
  const session = (await supportsTransactions()) ? await mongoose.startSession() : null;
  session?.startTransaction();
  return {
    session,
    commit: async () => session?.commitTransaction(),
    /** Safe to call after a commit: then there is nothing left to undo. */
    abort: async () => {
      if (session?.inTransaction()) await session.abortTransaction();
    },
    end: () => session?.endSession(),
  };
}
