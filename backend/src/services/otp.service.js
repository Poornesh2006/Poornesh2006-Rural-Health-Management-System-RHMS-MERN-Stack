import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";
import { NotificationPreference } from "../models/notification-preference.model.js";
import { OtpCode } from "../models/otp-code.model.js";
import { Patient } from "../models/patient.model.js";
import { codeRequestSchema, codeVerifySchema } from "../validators/auth.validator.js";
import { toE164India } from "./channels/outbox.js";
import { findUserForLogin } from "./auth.service.js";
import { emailProviderService } from "./email-provider.service.js";
import { messageQueueService } from "./message-queue.service.js";
import { smsProviderService } from "./sms-provider.service.js";

/*
 * One-time codes: sign in without a password, reset a password, prove a
 * phone number at sign-up. Six digits, 10 minutes, five tries, one use.
 * The code is stored only as a keyed hash, and the reply never tells whether
 * an account exists.
 */

export const CODE_MINUTES = 10;
const MAX_TRIES = 5;

const keyed = (value) => createHmac("sha256", env.jwtSecret).update(String(value)).digest("hex");
const normalise = (identifier) => toE164India(identifier) || String(identifier).trim().toLowerCase();
const hashIdentifier = (identifier) => keyed(`id:${normalise(identifier)}`);
const hashCode = (identifier, purpose, code) => keyed(`code:${purpose}:${normalise(identifier)}:${code}`);

function httpError(statusCode, message, field) {
  return Object.assign(new Error(message), { statusCode, ...(field ? { errors: [{ field, message }] } : {}) });
}

/** On a development computer codes go to the message preview; in production a real channel is needed. */
const usable = (provider) => {
  const status = provider.getStatus();
  return status.live || (env.nodeEnv !== "production" && status.configured);
};
export const codeChannels = () => ({ sms: usable(smsProviderService), email: usable(emailProviderService) });

/** Tries SMS first, then email. Returns the channel that worked, or "". */
async function sendCode({ phone, email, code, language, user }) {
  const channels = codeChannels();
  const routes = [channels.sms && toE164India(phone) ? ["sms", toE164India(phone)] : null, channels.email && email ? ["email", email] : null].filter(Boolean);
  for (const [channel, address] of routes) {
    const log = await messageQueueService.enqueue({
      channel,
      code: "otp",
      variables: { code, minutes: CODE_MINUTES },
      language,
      address,
      userRef: user?._id || null,
      patientRef: user?.patientRef || null,
      category: "security",
      urgent: true,
      ignoreSwitch: true,
    });
    const result = await messageQueueService.sendNow(log);
    if (["sent", "delivered"].includes(result?.status) || (env.nodeEnv !== "production" && result?.status === "not_sent")) return channel;
  }
  return "";
}

export const otpService = {
  async request(body) {
    const input = codeRequestSchema.parse(body || {});
    const channels = codeChannels();
    if (!channels.sms && !channels.email) throw httpError(503, "Codes can't be sent right now. Please sign in with your password or call the clinic.");

    let user = null;
    let phone = "";
    let email = "";
    let language = input.language || "en";
    if (input.purpose === "signup") {
      phone = toE164India(input.identifier);
      if (!phone) throw httpError(400, "Enter a 10-digit mobile number", "phone");
      email = input.email || "";
      if (!channels.sms && !email) throw httpError(400, "Enter your email address so we can send the code", "email");
    } else {
      user = await findUserForLogin(input.identifier);
      if (!user?.isActive) return { sent: true, minutes: CODE_MINUTES };
      phone = user.phone;
      email = user.email.endsWith("@patient.rhms.local") ? "" : user.email;
      if (!email && user.patientRef) email = (await Patient.findById(user.patientRef, "email").lean())?.email || "";
      language = (await NotificationPreference.findOne({ user: user._id }, "preferredLanguage").lean())?.preferredLanguage || language;
    }

    const code = String(randomInt(0, 1000000)).padStart(6, "0");
    // Only the newest code works.
    const identifierHash = hashIdentifier(input.identifier);
    await OtpCode.updateMany({ identifierHash, purpose: input.purpose, usedAt: null }, { $set: { usedAt: new Date() } });
    const row = await OtpCode.create({
      purpose: input.purpose,
      identifierHash,
      user: user?._id || null,
      codeHash: hashCode(input.identifier, input.purpose, code),
      expiresAt: new Date(Date.now() + CODE_MINUTES * 60000),
    });
    const channel = await sendCode({ phone, email, code, language, user });
    if (channel) await OtpCode.updateOne({ _id: row._id }, { $set: { channel } });
    else if (input.purpose === "signup") {
      // Written for the person signing up, so it is shown in production too.
      throw Object.assign(httpError(502, "We couldn't send the code. Check the number and email, then try again."), { expose: true });
    }
    // For existing accounts stay silent about failures: the answer must not reveal that the account exists.
    return { sent: true, minutes: CODE_MINUTES, ...(input.purpose === "signup" ? { channel } : {}) };
  },

  /** Checks a code. Login / reset: returns the user. Sign-up: returns { channel }. */
  async verify(body) {
    const input = codeVerifySchema.parse(body || {});
    const wrong = () => httpError(400, "That code is wrong or has expired. Check it or ask for a new one.", "code");
    // Counting the try first means parallel guesses can't slip past the limit.
    const row = await OtpCode.findOneAndUpdate(
      { identifierHash: hashIdentifier(input.identifier), purpose: input.purpose, usedAt: null, expiresAt: { $gt: new Date() }, attempts: { $lt: MAX_TRIES } },
      { $inc: { attempts: 1 } },
      { sort: { createdAt: -1 }, returnDocument: "after" },
    );
    if (!row) throw wrong();
    const expected = Buffer.from(row.codeHash, "hex");
    const given = Buffer.from(hashCode(input.identifier, input.purpose, input.code), "hex");
    if (!timingSafeEqual(expected, given)) throw wrong();
    const used = await OtpCode.updateOne({ _id: row._id, usedAt: null }, { $set: { usedAt: new Date() } });
    if (used.modifiedCount !== 1) throw wrong();

    if (input.purpose === "signup") return { channel: row.channel };
    const user = await findUserForLogin(input.identifier);
    if (!user?.isActive || String(user._id) !== String(row.user)) throw wrong();
    return user;
  },
};
