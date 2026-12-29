import { z } from "zod";

// `email` is kept as the field name for compatibility; it may hold an email
// address, a mobile number or a Patient ID (patients only).
export const loginSchema = z.object({
  email: z.string().trim().min(3, "Enter your email, phone number or Patient ID").max(120),
  password: z.string().min(8, "Password must be at least 8 characters"),
  rememberMe: z.boolean().optional(),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

const newPassword = z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters").regex(/[A-Z]/, "Password must contain an uppercase letter").regex(/[0-9]/, "Password must contain a number");

export const codeRequestSchema = z.object({
  purpose: z.enum(["login", "reset", "signup"]),
  identifier: z.string().trim().min(3, "Enter your email, phone number or Patient ID").max(120),
  /** Sign-up only: used when codes can't go by SMS. */
  email: z.string().trim().toLowerCase().email("Enter a valid email address").optional().or(z.literal("")),
  language: z.enum(["en", "ta"]).optional(),
});

export const codeVerifySchema = z.object({
  purpose: z.enum(["login", "reset", "signup"]),
  identifier: z.string().trim().min(3).max(120),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

const nameText = (label) =>
  z.string({ required_error: `Enter your ${label}` }).trim().min(1, `Enter your ${label}`).max(60).regex(/^[\p{L}\p{M} .'-]+$/u, `Use letters only in your ${label}`);

export const signupSchema = z.object({
  firstName: nameText("first name"),
  lastName: nameText("last name or initial"),
  gender: z.enum(["male", "female", "other"], { errorMap: () => ({ message: "Choose a gender" }) }),
  dateOfBirth: z.string({ required_error: "Enter your date of birth" }).regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth"),
  phone: z.string({ required_error: "Enter your mobile number" }).trim().min(10, "Enter a 10-digit mobile number").max(16),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").optional().or(z.literal("")),
  village: z.string().trim().max(60).optional().default(""),
  password: newPassword,
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
  language: z.enum(["en", "ta"]).optional().default("en"),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: "Please accept the terms to continue" }) }),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password: newPassword,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(8),
  newPassword: z.string().min(8).regex(/[A-Z]/, "Password must contain an uppercase letter").regex(/[0-9]/, "Password must contain a number"),
});
