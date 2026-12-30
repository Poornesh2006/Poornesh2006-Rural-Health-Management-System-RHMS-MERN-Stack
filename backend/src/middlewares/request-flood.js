/*
 * A generous ceiling on requests per address, kept in memory so it costs
 * nothing. Sign-in, codes and bookings have their own stricter limits
 * (middlewares/rate-limit.js), shared through the database.
 */
import { env } from "../config/env.js";

const LIMIT = env.requestsPerMinute;
const WINDOW_MS = 60000;
let hits = new Map();
let windowEnds = 0;

export function requestFlood(request, response, next) {
  const now = Date.now();
  if (now > windowEnds) {
    hits = new Map();
    windowEnds = now + WINDOW_MS;
  }
  const count = (hits.get(request.ip) || 0) + 1;
  hits.set(request.ip, count);
  if (count <= LIMIT) return next();
  response.setHeader("Retry-After", Math.ceil((windowEnds - now) / 1000));
  return next(Object.assign(new Error("Too many requests. Please wait a minute."), { statusCode: 429 }));
}
