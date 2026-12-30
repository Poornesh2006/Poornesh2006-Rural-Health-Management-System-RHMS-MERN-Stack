import { CLINIC_TIMEZONE } from "../constants/care-plan.js";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { messageCenterService } from "./message-center.service.js";
import { messageQueueService } from "./message-queue.service.js";
import { notificationService } from "./notification.service.js";
import { reminderService } from "./reminder.service.js";

/*
 * Background jobs. They run inside the API (RUN_JOBS_IN=api) or in the
 * separate worker (`npm run start:worker`). All state is in the database and
 * every piece of work is claimed first, so running twice is harmless.
 */
const jobs = {
  /** Plan and deliver reminders (visits, doses, refills, birthdays …). */
  reminders: { seconds: env.reminderTickSeconds, run: () => reminderService.runTick() },
  /** Bell entries queued for a later time. */
  notifications: { seconds: 60, run: () => notificationService.dispatchDueScheduled() },
  /** Announcements that are due. */
  announcements: { seconds: 30, run: () => messageCenterService.runDueCampaigns() },
  /** Queued email / SMS / WhatsApp. */
  messages: { seconds: 10, run: () => messageQueueService.processDue() },
};

const running = new Set();
const lastRun = {};
let timers = [];

async function runJob(name) {
  if (running.has(name)) return; // the previous round is still busy
  running.add(name);
  try {
    await jobs[name].run();
    lastRun[name] = { at: new Date(), ok: true };
  } catch (error) {
    lastRun[name] = { at: new Date(), ok: false };
    logger.error({ job: name, message: error.message, stack: error.stack }, "Background job failed");
  } finally {
    running.delete(name);
  }
}

export const jobsService = {
  start() {
    if (timers.length) return;
    timers = Object.entries(jobs).map(([name, job]) => setInterval(() => runJob(name), job.seconds * 1000));
    setTimeout(() => this.runAll(), 5000); // catch up shortly after start-up
    logger.info({ reminderTickSeconds: env.reminderTickSeconds, timezone: CLINIC_TIMEZONE }, "Background jobs started");
  },

  /** One round of everything, in order. Also used when a free host wakes the server up. */
  async runAll() {
    for (const name of Object.keys(jobs)) await runJob(name);
    return { jobs: lastRun };
  },

  stop() {
    timers.forEach(clearInterval);
    timers = [];
  },
};
