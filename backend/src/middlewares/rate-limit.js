/*
 * Simple in-memory fixed-window rate limiter (per user, else per IP).
 * Fine for a single server instance; use a shared store if you scale out.
 */
const buckets = new Map();
let lastSweep = Date.now();

function sweep(now) {
  // Remove counters from past windows once a minute so memory stays bounded.
  if (now - lastSweep < 60 * 1000) return;
  lastSweep = now;
  for (const [key, entry] of buckets) {
    if (entry.expiresAt <= now) buckets.delete(key);
  }
}

export function createRateLimiter({ name, limit, windowMs, message, key }) {
  return function rateLimit(request, response, next) {
    const now = Date.now();
    sweep(now);

    const identifier = key?.(request) || request.user?.sub || request.ip || "anonymous";
    const windowStart = Math.floor(now / windowMs) * windowMs;
    const bucketKey = `${name}:${identifier}:${windowStart}`;
    const entry = buckets.get(bucketKey) || { count: 0, expiresAt: windowStart + windowMs };
    entry.count += 1;
    buckets.set(bucketKey, entry);

    if (entry.count > limit) {
      response.setHeader("Retry-After", Math.ceil((entry.expiresAt - now) / 1000));
      const error = new Error(message || "Too many requests. Please wait and try again.");
      error.statusCode = 429;
      return next(error);
    }

    return next();
  };
}
