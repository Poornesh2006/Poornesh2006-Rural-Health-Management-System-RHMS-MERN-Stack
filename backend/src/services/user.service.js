import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { auditService } from "./audit.service.js";
import { User } from "../models/user.model.js";
import { userRepository } from "../repositories/user.repository.js";
import { createUserSchema, updateUserSchema } from "../validators/user.validator.js";

function sanitizeUser(user) {
  if (!user) {
    return null;
  }

  const source = user.toObject ? user.toObject() : user;
  const { passwordHash, refreshTokens, resetPasswordTokenHash, ...safeUser } = source;
  return safeUser;
}

function httpError(statusCode, message, field) {
  return Object.assign(new Error(message), { statusCode, ...(field ? { errors: [{ field, message }] } : {}) });
}

async function findStaff(userId) {
  const user = mongoose.isValidObjectId(userId) ? await User.findOne({ _id: userId, role: { $ne: "patient" } }) : null;
  if (!user) throw httpError(404, "User not found");
  return user;
}

function signOutEverywhere(user) {
  user.refreshTokens = [];
  user.activeSessions = [];
}

export const userService = {
  async createUser(payload, tenant) {
    const parsedPayload = createUserSchema.parse(payload);
    const existingUser = await userRepository.findByEmail(parsedPayload.email);

    if (existingUser) {
      const error = new Error("A user with this email already exists");
      error.statusCode = 409;
      throw error;
    }

    const passwordHash = await bcrypt.hash(parsedPayload.password, 12);
    const user = await userRepository.create({
      ...parsedPayload,
      title: parsedPayload.title ?? (parsedPayload.role === "doctor" ? "Dr." : ""),
      passwordHash,
      organizationRef: tenant?.organizationId || null,
      primaryFacilityRef: payload.primaryFacilityRef || tenant?.facilityId || null,
      activeFacilityRef: payload.primaryFacilityRef || tenant?.facilityId || null,
      allowedFacilities: payload.allowedFacilities?.length ? payload.allowedFacilities : tenant?.facilityId ? [tenant.facilityId] : [],
    });

    return sanitizeUser(user);
  },

  async listUsers(query, tenant) {
    const result = await userRepository.findAll({
      search: query.search || "",
      role: query.role,
      page: Number(query.page || 1),
      limit: Number(query.limit || 10),
      tenant,
    });

    return {
      items: result.items.map(sanitizeUser),
      pagination: {
        page: Number(query.page || 1),
        limit: Number(query.limit || 10),
        total: result.total,
      },
    };
  },

  async updateUser(userId, payload, actor) {
    const parsedPayload = updateUserSchema.parse(payload || {});
    const user = await findStaff(userId);
    const losesAdmin = user.role === "admin" && (parsedPayload.isActive === false || (parsedPayload.role && parsedPayload.role !== "admin"));
    if (losesAdmin) {
      if (String(user._id) === actor.sub) throw httpError(409, "You can't remove your own admin access");
      if ((await User.countDocuments({ role: "admin", isActive: true })) <= 1) throw httpError(409, "The clinic needs at least one active admin");
    }
    if (parsedPayload.email && (await User.exists({ email: parsedPayload.email.toLowerCase(), _id: { $ne: user._id } }))) throw httpError(409, "A user with this email already exists", "email");

    Object.assign(user, parsedPayload);
    if (parsedPayload.isActive === false) signOutEverywhere(user);
    await user.save();
    await auditService.record({ actor, action: "staff_account_updated", resourceType: "user", resourceId: user.email, metadata: { fields: Object.keys(parsedPayload) } });
    return sanitizeUser(user);
  },

  /** An admin sets a temporary password; the person must replace it at the next sign-in. */
  async resetPassword(userId, payload, actor) {
    const { password } = createUserSchema.pick({ password: true }).parse(payload || {});
    const user = await findStaff(userId);
    if (String(user._id) === actor.sub) throw httpError(409, "Change your own password under Settings");
    user.passwordHash = await bcrypt.hash(password, 12);
    user.mustChangePassword = true;
    signOutEverywhere(user);
    await user.save();
    await auditService.record({ actor, action: "staff_password_reset", resourceType: "user", resourceId: user.email });
    return { updated: true };
  },

  async deleteUser(userId, actorId = null) {
    const user = await userRepository.findById(userId);

    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 404;
      throw error;
    }

    // Accounts are never erased: their name stays on the records they created.
    // The account is switched off, signed out everywhere and hidden.
    user.isActive = false;
    user.refreshTokens = [];
    user.activeSessions = [];
    await user.save();
    await User.softDeleteOne({ _id: user._id }, actorId);
    return { deleted: true };
  },

  sanitizeUser,
};
