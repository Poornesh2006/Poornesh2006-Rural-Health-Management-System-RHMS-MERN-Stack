import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "staging", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1).default("mongodb://localhost:27017/rhms"),
  JWT_SECRET: z.string().min(8).default("change-me"),
  JWT_EXPIRES_IN: z.string().min(1).default("1h"),
  JWT_REFRESH_SECRET: z.string().min(8).default("change-refresh-me"),
  JWT_REFRESH_EXPIRES_IN: z.string().min(1).default("7d"),
  CORS_ORIGIN: z.string().min(1).default("http://localhost:5173"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  APP_BASE_URL: z.string().url().default("http://localhost:5000"),
  FRONTEND_URL: z.string().url().default("http://localhost:5173"),
  SMTP_HOST: z.string().default(""),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().default(""),
  SMTP_PASS: z.string().default(""),
  SMTP_FROM: z.string().default("noreply@rphc.gov"),
  EMAIL_PREVIEW_MODE: z.enum(["true", "false"]).default("true"),
  // "preview" (alias "mock"): nothing is sent; messages show in the admin message preview.
  SMS_PROVIDER: z.enum(["preview", "mock", "twilio", "fast2sms"]).default("preview"),
  SMS_FROM: z.string().default("RHMS"),
  SMS_API_KEY: z.string().default(""),
  TWILIO_ACCOUNT_SID: z.string().default(""),
  TWILIO_AUTH_TOKEN: z.string().default(""),
  TWILIO_PHONE_NUMBER: z.string().default(""),
  TWILIO_WHATSAPP_FROM: z.string().default(""),
  WHATSAPP_PROVIDER: z.enum(["preview", "mock", "twilio", "meta"]).default("preview"),
  WHATSAPP_TOKEN: z.string().default(""),
  WHATSAPP_PHONE_NUMBER_ID: z.string().default(""),
  WHATSAPP_TEMPLATE_NAME: z.string().default(""),
  WHATSAPP_TEMPLATE_LANGUAGE: z.string().default("en"),
  PUSH_PUBLIC_KEY: z.string().default(""),
  PUSH_PRIVATE_KEY: z.string().default(""),
  PUSH_SUBJECT: z.string().default("mailto:admin@rphc.gov"),
  BACKUP_STORAGE_PATH: z.string().default("./backups"),
  BACKUP_ENCRYPTION_KEY: z.string().default("rhms-development-backup-key"),
  RETENTION_DAYS: z.coerce.number().int().positive().default(30),
  SESSION_TIMEOUT_MINUTES: z.coerce.number().int().positive().default(30),
  CLINIC_TIMEZONE: z.string().default("Asia/Kolkata"),
  // Names used only when the database has no organisation / facility yet.
  ORGANIZATION_NAME: z.string().min(2).default("District Health Society"),
  FACILITY_NAME: z.string().min(2).default("Primary Health Centre"),
  // Reminders: "auto" = test tools on in development, off in production.
  REMINDER_TEST_MODE: z.enum(["auto", "true", "false"]).default("auto"),
  REMINDER_TICK_SECONDS: z.coerce.number().int().min(5).max(3600).optional(),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const details = parsedEnv.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join(", ");
  throw new Error(`Environment validation failed: ${details}`);
}

const source = parsedEnv.data;

// Refuse to run in production with the built-in development secrets.
if (source.NODE_ENV === "production") {
  const weak = [];
  if (source.JWT_SECRET === "change-me" || source.JWT_SECRET.length < 32) weak.push("JWT_SECRET");
  if (source.JWT_REFRESH_SECRET === "change-refresh-me" || source.JWT_REFRESH_SECRET.length < 32) weak.push("JWT_REFRESH_SECRET");
  if (source.JWT_SECRET === source.JWT_REFRESH_SECRET) weak.push("JWT_REFRESH_SECRET (must differ from JWT_SECRET)");
  if (source.BACKUP_ENCRYPTION_KEY === "rhms-development-backup-key") weak.push("BACKUP_ENCRYPTION_KEY");
  if (weak.length) {
    throw new Error(`Set strong values (32+ random characters) for: ${weak.join(", ")}`);
  }
}

// Test mode adds a fast scheduler tick and "pretend it's a later time" tools.
// It is never allowed in production because time travel changes real records.
const reminderTestMode = source.NODE_ENV !== "production" && (source.REMINDER_TEST_MODE === "true" || (source.REMINDER_TEST_MODE === "auto" && source.NODE_ENV === "development"));

export const env = {
  clinicTimezone: source.CLINIC_TIMEZONE,
  organizationName: source.ORGANIZATION_NAME,
  facilityName: source.FACILITY_NAME,
  reminderTestMode,
  reminderTickSeconds: source.REMINDER_TICK_SECONDS || (reminderTestMode ? 15 : 60),
  port: source.PORT,
  nodeEnv: source.NODE_ENV,
  mongoUri: source.MONGODB_URI,
  jwtSecret: source.JWT_SECRET,
  jwtExpiresIn: source.JWT_EXPIRES_IN,
  jwtRefreshSecret: source.JWT_REFRESH_SECRET,
  jwtRefreshExpiresIn: source.JWT_REFRESH_EXPIRES_IN,
  corsOrigins: source.CORS_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean),
  logLevel: source.LOG_LEVEL,
  appBaseUrl: source.APP_BASE_URL,
  frontendUrl: source.FRONTEND_URL,
  smtpHost: source.SMTP_HOST,
  smtpPort: source.SMTP_PORT,
  smtpUser: source.SMTP_USER,
  smtpPass: source.SMTP_PASS,
  smtpFrom: source.SMTP_FROM,
  emailPreviewMode: source.EMAIL_PREVIEW_MODE === "true",
  smsProvider: source.SMS_PROVIDER === "preview" ? "mock" : source.SMS_PROVIDER,
  smsFrom: source.SMS_FROM,
  smsApiKey: source.SMS_API_KEY,
  twilioAccountSid: source.TWILIO_ACCOUNT_SID,
  twilioAuthToken: source.TWILIO_AUTH_TOKEN,
  twilioPhoneNumber: source.TWILIO_PHONE_NUMBER,
  twilioWhatsappFrom: source.TWILIO_WHATSAPP_FROM,
  whatsappProvider: source.WHATSAPP_PROVIDER === "preview" ? "mock" : source.WHATSAPP_PROVIDER,
  whatsappToken: source.WHATSAPP_TOKEN,
  whatsappPhoneNumberId: source.WHATSAPP_PHONE_NUMBER_ID,
  whatsappTemplateName: source.WHATSAPP_TEMPLATE_NAME,
  whatsappTemplateLanguage: source.WHATSAPP_TEMPLATE_LANGUAGE,
  pushPublicKey: source.PUSH_PUBLIC_KEY,
  pushPrivateKey: source.PUSH_PRIVATE_KEY,
  pushSubject: source.PUSH_SUBJECT,
  backupStoragePath: source.BACKUP_STORAGE_PATH,
  backupEncryptionKey: source.BACKUP_ENCRYPTION_KEY,
  retentionDays: source.RETENTION_DAYS,
  sessionTimeoutMinutes: source.SESSION_TIMEOUT_MINUTES,
};
