import { reminderService } from "../services/reminder.service.js";
import { auditService } from "../services/audit.service.js";
import { apiResponse } from "../utils/api-response.js";
import { outbox } from "../services/channels/outbox.js";
import { pushProviderService } from "../services/push-provider.service.js";
import { smsProviderService } from "../services/sms-provider.service.js";
import { whatsappProviderService } from "../services/whatsapp-provider.service.js";
import { emailProviderService } from "../services/email-provider.service.js";

/** Which delivery channels are set up, plus the message preview (messages not sent: no provider key). */
export async function getReminderChannels(request, response, next) {
  try {
    response.json(
      apiResponse("Delivery channels", {
        channels: [
          { channel: "in_app", provider: "built-in", configured: true, live: true },
          { ...pushProviderService.getStatus(), live: pushProviderService.getStatus().configured },
          smsProviderService.getStatus(),
          whatsappProviderService.getStatus(),
          emailProviderService.getStatus(),
        ],
        outbox: await outbox.list(),
      }),
    );
  } catch (error) {
    next(error);
  }
}

export async function clearReminderOutbox(request, response, next) {
  try {
    await outbox.clear();
    response.json(apiResponse("Message preview cleared", { outbox: [] }));
  } catch (error) {
    next(error);
  }
}

export async function listReminders(request, response, next) {
  try {
    response.json(apiResponse("Reminders", await reminderService.list(request.query)));
  } catch (error) {
    next(error);
  }
}

export async function getReminderStats(request, response, next) {
  try {
    response.json(apiResponse("Reminder status", await reminderService.stats()));
  } catch (error) {
    next(error);
  }
}

/** Runs the reminder engine now. Body { asOf } (test mode only) pretends it is that time. */
export async function runReminders(request, response, next) {
  try {
    const asOf = request.body?.asOf || undefined;
    const result = await reminderService.runTick({ asOf });
    await auditService.record({ actor: request.user, action: "reminders_run", resourceType: "reminder", metadata: { asOf: asOf || null } });
    response.json(apiResponse(result.busy ? "Reminders are already running — try again in a moment" : "Reminder check finished", result));
  } catch (error) {
    next(error);
  }
}

export async function retryReminder(request, response, next) {
  try {
    const result = await reminderService.retry(request.params.reminderId);
    if (!result) {
      const error = new Error("Only failed reminders can be retried");
      error.statusCode = 409;
      throw error;
    }
    response.json(apiResponse("Reminder queued again", result));
  } catch (error) {
    next(error);
  }
}
