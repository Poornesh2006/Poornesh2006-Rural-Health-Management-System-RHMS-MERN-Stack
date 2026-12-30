import { z } from "zod";
import { STAFF_ROLES } from "../constants/roles.js";

// Staff accounts only — patient logins are created from the patient record.
const roleValues = STAFF_ROLES;

export const createUserSchema = z.object({
  title: z.enum(["", "Dr."]).optional(),
  firstName: z.string().trim().min(2, "Enter the name").max(60),
  lastName: z.string().trim().min(1, "Enter the initial").max(60),
  firstNameTa: z.string().trim().max(60).optional(),
  lastNameTa: z.string().trim().max(60).optional(),
  gender: z.enum(["", "male", "female", "other"]).optional(),
  designation: z.string().trim().max(80).optional(),
  email: z.string().email(),
  phone: z.string().min(10).max(15).optional().or(z.literal("")),
  password: z.string().min(8).regex(/[A-Z]/, "Password must contain an uppercase letter").regex(/[0-9]/, "Password must contain a number"),
  role: z.enum(roleValues),
  avatarUrl: z.string().url().optional().or(z.literal("")),
});

export const updateUserSchema = createUserSchema.partial().omit({ password: true }).extend({
  isActive: z.boolean().optional(),
});
