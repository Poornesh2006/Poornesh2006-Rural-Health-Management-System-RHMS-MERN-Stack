/*
 * Separate background worker: `npm run start:worker`. Use it together with
 * RUN_JOBS_IN=worker on the API. Without it the API runs the jobs itself.
 */
import mongoose from "mongoose";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { jobsService } from "./services/jobs.service.js";

mongoose.set("autoIndex", false);

try {
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 15000 });
  jobsService.start();
  logger.info("RHMS worker started");
} catch (error) {
  logger.error({ message: error.message }, "Failed to start RHMS worker");
  process.exit(1);
}

for (const signal of ["SIGTERM", "SIGINT"]) {
  process.once(signal, async () => {
    jobsService.stop();
    await mongoose.disconnect();
    process.exit(0);
  });
}
