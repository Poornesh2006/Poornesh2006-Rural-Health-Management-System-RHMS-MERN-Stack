import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import webpush from "web-push";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { PushSubscription } from "../models/push-subscription.model.js";
import { createSha256Hash } from "../utils/security.js";
import { outbox } from "./channels/outbox.js";

/*
 * Web push (phone / desktop notifications that arrive even when the app is
 * closed). Uses VAPID keys from .env (PUSH_PUBLIC_KEY / PUSH_PRIVATE_KEY).
 *
 * In development only, if no keys are set, a key pair is generated once and
 * kept in backend/.vapid-dev.json (git-ignored) so push works out of the box.
 * In production the keys MUST come from .env; without them push is disabled.
 */

const DEV_KEY_FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../.vapid-dev.json");

function resolveKeys() {
  if (env.pushPublicKey && env.pushPrivateKey) {
    return { publicKey: env.pushPublicKey, privateKey: env.pushPrivateKey, source: "env" };
  }
  if (env.nodeEnv === "production") return null;
  try {
    if (fs.existsSync(DEV_KEY_FILE)) {
      return { ...JSON.parse(fs.readFileSync(DEV_KEY_FILE, "utf8")), source: "development" };
    }
    const keys = webpush.generateVAPIDKeys();
    fs.writeFileSync(DEV_KEY_FILE, JSON.stringify(keys, null, 2));
    logger.info("Generated development web-push keys (backend/.vapid-dev.json)");
    return { ...keys, source: "development" };
  } catch (error) {
    logger.warn({ message: error.message }, "Could not create development web-push keys");
    return null;
  }
}

let keys;
function getKeys() {
  if (keys === undefined) {
    keys = resolveKeys();
    if (keys) webpush.setVapidDetails(env.pushSubject, keys.publicKey, keys.privateKey);
  }
  return keys;
}

export const pushProviderService = {
  getStatus() {
    const current = getKeys();
    return { channel: "push", provider: "web-push", configured: Boolean(current), keySource: current?.source || "missing" };
  },

  getPublicKey() {
    return getKeys()?.publicKey || null;
  },

  async subscribe(userId, subscription, userAgent = "") {
    if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
      const error = new Error("Invalid push subscription");
      error.statusCode = 400;
      throw error;
    }
    const endpointHash = createSha256Hash(subscription.endpoint);
    return PushSubscription.findOneAndUpdate(
      { endpointHash },
      {
        user: userId,
        endpointHash,
        endpoint: subscription.endpoint,
        subscription: { endpoint: subscription.endpoint, keys: subscription.keys },
        userAgent: String(userAgent).slice(0, 300),
        lastUsedAt: new Date(),
        activeStatus: true,
      },
      { returnDocument: "after", upsert: true },
    ).lean();
  },

  async unsubscribe(userId, endpointHash) {
    await PushSubscription.findOneAndUpdate({ user: userId, endpointHash }, { activeStatus: false });
    return { success: true };
  },

  async listForUser(userId) {
    return PushSubscription.find({ user: userId, activeStatus: true }).lean();
  },

  /**
   * Sends to every device the user has enabled. Returns the successful sends.
   * Subscriptions the push service reports as gone (404/410) are switched off.
   */
  async send(notification, subscriptions) {
    if (!subscriptions.length) return [];
    const payload = JSON.stringify({
      title: notification.title,
      body: notification.message,
      url: notification.actionUrl || "/",
      tag: notification.relatedEntityId || String(notification._id || ""),
    });

    if (!getKeys()) {
      await outbox.add({ channel: "push", provider: "disabled", to: "device", title: notification.title, body: notification.message });
      return [];
    }

    const sent = [];
    for (const item of subscriptions) {
      try {
        const result = await webpush.sendNotification(item.subscription, payload, { TTL: 60 * 60 * 12, urgency: "high" });
        sent.push({ endpointHash: item.endpointHash, providerMessageId: result.headers?.location || `push-${item.endpointHash.slice(0, 10)}` });
        await PushSubscription.updateOne({ _id: item._id }, { lastUsedAt: new Date() });
      } catch (error) {
        if (error.statusCode === 404 || error.statusCode === 410) {
          await PushSubscription.updateOne({ _id: item._id }, { activeStatus: false });
        }
        logger.warn({ statusCode: error.statusCode, message: error.body || error.message }, "Web push failed");
      }
    }
    return sent;
  },
};
