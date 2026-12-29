/*
 * Email / SMS / WhatsApp rules shared by the message queue, the templates and
 * the Message Center.
 */

export const MESSAGE_CHANNELS = ["email", "sms", "whatsapp", "push"];

/**
 * queued    waiting for the worker (or for quiet hours to end)
 * sending   claimed by a worker right now
 * sent      accepted by the provider
 * delivered the provider confirmed it reached the person
 * failed    every try failed (or the provider reported a bounce)
 * not_sent  that channel has no provider keys yet; nothing left the server
 * cancelled no longer needed (e.g. a dose reminder that would arrive too late)
 */
export const MESSAGE_STATUSES = ["queued", "sending", "sent", "delivered", "failed", "not_sent", "cancelled"];

/** No email / SMS / WhatsApp between these clinic-local times, except sign-in codes. */
export const QUIET_HOURS = { start: "21:00", end: "07:00" };

export const MAX_MESSAGE_ATTEMPTS = 3;
/** Wait before try 2 and try 3, in minutes. */
export const MESSAGE_RETRY_MINUTES = [1, 5];
/** A message stuck in "sending" longer than this is picked up again. */
export const MESSAGE_LOCK_MINUTES = 5;

/**
 * Reminders that arrive several times a day. They go by SMS only when the
 * patient switched SMS on, never as a stand-in for a missing email address.
 */
export const FREQUENT_CODES = ["dose", "health_check"];

/** Codes for sign-in, sign-up and password reset: sent at once, day or night. */
export const URGENT_CODES = ["otp"];

/** Where the button in the message leads (path in the web app). */
export const MESSAGE_LINKS = {
  appointment_booked: "/my-appointments",
  appointment_rescheduled: "/my-appointments",
  appointment_cancelled: "/my-appointments?book=1",
  visit_day_before: "/my-appointments",
  visit_morning: "/my-appointments",
  missed_visit: "/my-appointments?book=1",
  dose: "/",
  refill: "/my-appointments?book=1",
  expiry: "/",
  health_check: "/my-health",
  prescription_added: "/my-record?tab=prescriptions",
  report_uploaded: "/my-record?tab=reports",
  welcome: "/",
  otp: "",
  birthday: "",
  yearly_checkup: "/my-appointments?book=1",
  visit_feedback: "/my-feedback",
  payment_receipt: "/my-bills",
  announcement: "/",
};
