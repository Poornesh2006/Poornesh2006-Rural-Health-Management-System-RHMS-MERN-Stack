import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { notificationService } from "./notification.service.js";
import { reminderService } from "./reminder.service.js";

/*
 * Background jobs, started once by server.js:
 *  - every 60 s: send notifications that were queued for a later time;
 *  - every REMINDER_TICK_SECONDS (60 s, or 15 s in test mode): run the
 *    patient reminder engine (visits, doses, refills, expiry, missed visits).
 * Both are safe to run on several servers at once (work is claimed atomically).
 */

let notificationTimer;
let reminderTimer;

async function runReminderTick() {
  try {
    const result = await reminderService.runTick();
    const sent = result.delivered?.sent || 0;
    const missed = result.visitChecks?.missed || 0;
    if (sent || missed || result.delivered?.failed) {
      logger.info({ delivered: result.delivered, visitChecks: result.visitChecks, planned: result.planned }, "Reminder tick");
    }
  } catch (error) {
    logger.error({ message: error.message, stack: error.stack }, "Reminder tick failed");
  }
}

export const notificationSchedulerService = {
  start() {
    if (notificationTimer) {
      return;
    }

    notificationTimer = setInterval(async () => {
      try {
        const dispatched = await notificationService.dispatchDueScheduled();
        if (dispatched > 0) {
          logger.info({ dispatched }, "Dispatched scheduled notifications");
        }
      } catch (error) {
        logger.error({ error }, "Failed to dispatch scheduled notifications");
      }
    }, 60 * 1000);

    reminderTimer = setInterval(runReminderTick, env.reminderTickSeconds * 1000);
    setTimeout(runReminderTick, 5000); // catch up shortly after start-up
    logger.info({ tickSeconds: env.reminderTickSeconds, testMode: env.reminderTestMode }, "Reminder scheduler started");
  },
  stop() {
    if (notificationTimer) clearInterval(notificationTimer);
    if (reminderTimer) clearInterval(reminderTimer);
    notificationTimer = undefined;
    reminderTimer = undefined;
  },
};
