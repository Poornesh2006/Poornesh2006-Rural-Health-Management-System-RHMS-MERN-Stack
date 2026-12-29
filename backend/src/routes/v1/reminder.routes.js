import { Router } from "express";
import {
  clearReminderOutbox,
  getReminderChannels,
  getReminderStats,
  listReminders,
  retryReminder,
  runReminders,
} from "../../controllers/reminder.controller.js";
import { requireAuth, requireRoles } from "../../middlewares/auth.js";
import { ROLES } from "../../constants/roles.js";

/*
 * Reminder log and admin tools. Doctors can see the log (who was reminded,
 * what was skipped); only admins can run the engine, time-travel or retry.
 */
export const reminderRouter = Router();

reminderRouter.use(requireAuth, requireRoles(ROLES.ADMIN, ROLES.DOCTOR));
reminderRouter.get("/", listReminders);
reminderRouter.get("/stats", getReminderStats);
// The outbox holds message text (patient names, phones), so admins only.
reminderRouter.get("/channels", requireRoles(ROLES.ADMIN), getReminderChannels);
reminderRouter.delete("/outbox", requireRoles(ROLES.ADMIN), clearReminderOutbox);
reminderRouter.post("/run", requireRoles(ROLES.ADMIN), runReminders);
reminderRouter.post("/:reminderId/retry", requireRoles(ROLES.ADMIN), retryReminder);
