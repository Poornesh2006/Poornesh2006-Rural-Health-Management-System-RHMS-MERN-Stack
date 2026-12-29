import http from "http";
import mongoose from "mongoose";
import { app } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { initializeSocket } from "./socket/socket-server.js";
import { notificationSchedulerService } from "./services/notification-scheduler.service.js";
import { pendingMigrations } from "./db/migrations-status.js";

// Indexes and collections are created by migrations (npm run db:migrate),
// never by the server on start-up.
mongoose.set("autoIndex", false);

async function bootstrap() {
  try {
    await mongoose.connect(env.mongoUri, {
      // Fail fast on a bad Atlas URI/network policy instead of waiting until
      // the hosting platform terminates a process that has not bound its port.
      serverSelectionTimeoutMS: 15000,
    });
    const pending = await pendingMigrations();
    if (pending.length) {
      if (env.nodeEnv === "production") {
        throw new Error(`${pending.length} database migration(s) have not run. Run "npm run db:migrate" first.`);
      }
      logger.warn({ pending }, "Database migrations have not run. Run: npm run db:migrate");
    }
    const server = http.createServer(app);
    initializeSocket(server, env.corsOrigins);
    notificationSchedulerService.start();
    server.listen(env.port, "0.0.0.0", () => {
      logger.info({ port: env.port }, "RHMS API listening");
    });
    const shutdown = async (signal) => {
      logger.info({ signal }, "RHMS API shutting down");
      notificationSchedulerService.stop?.();
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
    };
    process.once("SIGTERM", () => shutdown("SIGTERM"));
    process.once("SIGINT", () => shutdown("SIGINT"));
  } catch (error) {
    // Emit a concise startup cause for platform logs without exposing config values.
    logger.error({ name: error.name, message: error.message }, "Failed to start RHMS API");
    console.error(`RHMS startup failed: ${error.message}`);
    process.exit(1);
  }
}

bootstrap();
