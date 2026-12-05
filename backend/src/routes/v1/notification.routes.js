import { Router } from "express";
import {
  createPushSubscription,
  deletePushSubscription,
  getPushPublicKey,
  getNotificationPreferences,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences,
} from "../../controllers/notification.controller.js";
import { blockUntilPasswordChanged, requireAuth } from "../../middlewares/auth.js";

export const notificationRouter = Router();

// Any signed-in user (staff or patient); results are limited to the caller's own notifications.
notificationRouter.use(requireAuth, blockUntilPasswordChanged);
notificationRouter.get("/", listNotifications);
notificationRouter.post("/read-all", markAllNotificationsRead);
notificationRouter.patch("/:notificationId/read", markNotificationRead);
notificationRouter.get("/preferences/me", getNotificationPreferences);
notificationRouter.put("/preferences/me", updateNotificationPreferences);
notificationRouter.get("/push/public-key", getPushPublicKey);
notificationRouter.post("/push-subscriptions", createPushSubscription);
notificationRouter.delete("/push-subscriptions/:endpointHash", deletePushSubscription);
