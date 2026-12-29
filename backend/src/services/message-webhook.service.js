import { messageQueueService } from "./message-queue.service.js";

/*
 * Delivery reports. Each provider calls /api/v1/webhooks/messages/<provider>/<secret>
 * in its own format; every reader below returns [id, "delivered" | "failed", reason].
 */
const list = (value) => (Array.isArray(value) ? value : [value]).filter(Boolean);
const pick = (value, delivered, failed) => (delivered.includes(value) ? "delivered" : failed.includes(value) ? "failed" : null);

const readers = {
  twilio: (body) => {
    const outcome = pick(body.MessageStatus, ["delivered", "read"], ["undelivered", "failed"]);
    return [outcome && [body.MessageSid, outcome, body.ErrorCode ? `Provider error code ${body.ErrorCode}` : ""]];
  },
  msg91: (body) =>
    list(typeof body.data === "string" ? JSON.parse(body.data) : body).flatMap((item) =>
      list(item.report || item).map((report) => {
        const text = String(report.desc || report.status || "").toUpperCase();
        const outcome = text === "1" || text === "DELIVERED" ? "delivered" : /FAIL|REJECT|NDNC|BLOCK|EXPIRED|^(2|9|16|17|25|26)$/.test(text) ? "failed" : null;
        return outcome && [item.requestId || item.request_id, outcome, report.desc || ""];
      }),
    ),
  brevo: (body) =>
    list(body).map((item) => {
      const outcome = pick(item.event, ["delivered"], ["hard_bounce", "soft_bounce", "blocked", "invalid_email", "error"]);
      return outcome && [item["message-id"], outcome, item.reason || item.event];
    }),
  resend: (body) => {
    const outcome = pick(body.type, ["email.delivered"], ["email.bounced", "email.failed"]);
    return [outcome && [body.data?.email_id, outcome, body.data?.bounce?.message || ""]];
  },
  sendgrid: (body) =>
    list(body).map((item) => {
      const outcome = pick(item.event, ["delivered"], ["bounce", "dropped"]);
      return outcome && [String(item.sg_message_id || "").split(".")[0], outcome, item.reason || ""];
    }),
  meta: (body) =>
    list(body.entry)
      .flatMap((entry) => list(entry.changes))
      .flatMap((change) => list(change.value?.statuses))
      .map((status) => {
        const outcome = pick(status.status, ["delivered", "read"], ["failed"]);
        return outcome && [status.id, outcome, status.errors?.[0]?.title || ""];
      }),
};

export const messageWebhookService = {
  supports: (provider) => Object.hasOwn(readers, provider),

  async handle(provider, body) {
    let updated = 0;
    for (const report of readers[provider](body || {}).filter(Boolean)) {
      // IDs are matched as plain text only, so a crafted object can't become a query.
      if (await messageQueueService.recordReport(String(report[0] || ""), report[1], String(report[2] || ""))) updated += 1;
    }
    return { updated };
  },
};
