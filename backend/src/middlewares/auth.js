import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { STAFF_ROLES } from "../constants/roles.js";
import { User } from "../models/user.model.js";

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/**
 * Verifies the access token AND re-checks the account in the database, so:
 *  - deactivated users are locked out immediately,
 *  - a signed-out / revoked session stops working immediately,
 *  - role changes take effect without waiting for the token to expire.
 * `request.user` keeps the same shape as the JWT payload (sub, role, email,
 * fullName, sessionId) plus `patientRef` and `mustChangePassword`.
 */
export async function requireAuth(request, _response, next) {
  const authHeader = request.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    return next(httpError(401, "Authentication required"));
  }

  let payload;
  try {
    payload = jwt.verify(authHeader.slice(7), env.jwtSecret);
  } catch {
    return next(httpError(401, "Invalid or expired token"));
  }

  try {
    const user = await User.findById(payload.sub)
      .select("role email fullName isActive activeSessions.sessionId activeSessions.revokedAt patientRef mustChangePassword")
      .lean();

    if (!user || !user.isActive) {
      return next(httpError(401, "Account is not active"));
    }

    if (payload.sessionId) {
      const session = (user.activeSessions || []).find((item) => item.sessionId === payload.sessionId);
      // Missing = signed out and cleaned up; revokedAt = signed out remotely.
      if (!session || session.revokedAt) {
        return next(httpError(401, "Session has been signed out"));
      }
    }

    request.user = {
      sub: String(user._id),
      role: user.role,
      email: user.email,
      fullName: user.fullName,
      sessionId: payload.sessionId || "",
      patientRef: user.patientRef ? String(user.patientRef) : null,
      mustChangePassword: Boolean(user.mustChangePassword),
    };
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireRoles(...roles) {
  return function roleGuard(request, _response, next) {
    if (!request.user) {
      return next(httpError(401, "Authentication required"));
    }

    if (!roles.includes(request.user.role)) {
      return next(httpError(403, "Access denied"));
    }

    return next();
  };
}

/** Any clinic staff member. Blocks patient accounts from staff-only APIs. */
export const requireStaff = requireRoles(...STAFF_ROLES);

/**
 * Patient accounts must replace their temporary password before using
 * anything else (only the auth endpoints stay open).
 */
export function blockUntilPasswordChanged(request, _response, next) {
  if (request.user?.mustChangePassword) {
    return next(httpError(403, "Please change your temporary password first"));
  }
  return next();
}
