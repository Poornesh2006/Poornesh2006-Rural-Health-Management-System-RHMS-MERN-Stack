/*
 * Fixed-window rate limiter (per user, else per IP). Counters are kept in the
 * rate_limit_hits table, so limits survive restarts and are shared by every
 * server. Rows remove themselves when their window ends (TTL index).
 * If the database cannot be reached the request is allowed (fail open),
 * so a database hiccup never locks everyone out of signing in.
 */
import { RateLimitHit } from "../models/rate-limit-hit.model.js";
import { logger } from "../config/logger.js";

export function createRateLimiter({ name, limit, windowMs, message, key }) {
  return async function rateLimit(request, response, next) {
    const now = Date.now();
    const identifier = key?.(request) || request.user?.sub || request.ip || "anonymous";
    const windowStart = Math.floor(now / windowMs) * windowMs;
    const expiresAt = windowStart + windowMs;

    let count = 0;
    try {
      const hit = await RateLimitHit.findOneAndUpdate(
        { key: `${name}:${identifier}`, windowStart: new Date(windowStart) },
        { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(expiresAt) } },
        { returnDocument: "after", upsert: true },
      ).lean();
      count = hit.count;
    } catch (error) {
      logger.warn({ name, message: error.message }, "Rate limit check skipped");
      return next();
    }

    if (count > limit) {
      response.setHeader("Retry-After", Math.ceil((expiresAt - now) / 1000));
      const error = new Error(message || "Too many requests. Please wait and try again.");
      error.statusCode = 429;
      return next(error);
    }

    return next();
  };
}
