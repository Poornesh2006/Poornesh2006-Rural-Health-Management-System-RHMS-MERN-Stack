import { ZodError } from "zod";
import { logger } from "../config/logger.js";

export function errorHandler(error, request, response, _next) {
  if (error instanceof ZodError) {
    logger.warn({ requestId: request.id, issues: error.issues }, "Validation failed");
    return response.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  // The database's own checks (a required value is missing, a value has the wrong form).
  if (error?.name === "ValidationError" && error.errors) {
    logger.warn({ requestId: request.id, message: error.message }, "Validation failed");
    return response.status(400).json({
      success: false,
      message: "Validation failed",
      errors: Object.values(error.errors).map((issue) => ({ field: issue.path, message: issue.kind === "required" ? `${issue.path} is required` : issue.message })),
    });
  }

  // A made-up or mistyped ID in the address.
  if (error?.name === "CastError") {
    logger.warn({ requestId: request.id, message: error.message }, "Unknown ID");
    return response.status(404).json({ success: false, message: "Not found" });
  }

  if (error?.code === 11000) {
    logger.warn({ requestId: request.id, keyPattern: error.keyPattern }, "Duplicate key error");
    return response.status(409).json({
      success: false,
      message: "A record with this value already exists",
      errors: Object.keys(error.keyPattern || {}).map((field) => ({
        field,
        message: `${field} must be unique`,
      })),
    });
  }

  const statusCode = error.statusCode || 500;

  // 4xx are expected outcomes (wrong password, no permission): log briefly as warnings.
  // Only real server faults (5xx) are errors with a stack trace.
  if (statusCode < 500) {
    logger.warn({ requestId: request.id, statusCode, message: error.message }, "Request rejected");
  } else {
    logger.error({ requestId: request.id, message: error.message, stack: error.stack, statusCode }, "Unhandled application error");
  }

  return response.status(statusCode).json({
    success: false,
    message: statusCode >= 500 && !error.expose && process.env.NODE_ENV === "production"
      ? "Internal server error"
      : error.message || "Internal server error",
    // Optional per-field messages, e.g. [{ field: "endDate", message: "..." }].
    ...(statusCode < 500 && Array.isArray(error.errors) ? { errors: error.errors } : {}),
  });
}
