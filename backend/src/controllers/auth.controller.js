import { userSettingService } from "../services/user-setting.service.js";
import { z } from "zod";
import { DEFAULT_LANGUAGE, LANGUAGE_CODES } from "../constants/languages.js";
import { authService } from "../services/auth.service.js";
import { notificationPreferenceService } from "../services/notification-preference.service.js";
import { otpService } from "../services/otp.service.js";
import { signupService } from "../services/signup.service.js";
import { apiResponse } from "../utils/api-response.js";

export async function login(request, response, next) {
  try {
    const result = await authService.login(request.body, {
      ipAddress: request.ip,
      userAgent: request.get("user-agent"),
    });
    response.json(apiResponse("Login successful", result));
  } catch (error) {
    next(error);
  }
}

export async function refreshToken(request, response, next) {
  try {
    const result = await authService.refreshAccessToken(request.body);
    response.json(apiResponse("Token refreshed successfully", result));
  } catch (error) {
    next(error);
  }
}

export async function logout(request, response, next) {
  try {
    const result = await authService.logout(request.body);
    response.json(apiResponse("Logout successful", result));
  } catch (error) {
    next(error);
  }
}

const contextOf = (request) => ({ ipAddress: request.ip, userAgent: request.get("user-agent") });

/** Sends a one-time code. The answer is the same whether or not the account exists. */
export async function requestCode(request, response, next) {
  try {
    response.json(apiResponse("If the details match, a code is on its way", await otpService.request(request.body)));
  } catch (error) {
    next(error);
  }
}

/** Sign in with a code instead of a password. */
export async function loginWithCode(request, response, next) {
  try {
    const user = await otpService.verify({ ...request.body, purpose: "login" });
    response.json(apiResponse("Login successful", await authService.createSession(user, contextOf(request))));
  } catch (error) {
    next(error);
  }
}

/** A correct reset code gives a short-lived token for choosing a new password. */
export async function verifyResetCode(request, response, next) {
  try {
    const user = await otpService.verify({ ...request.body, purpose: "reset" });
    response.json(apiResponse("Code accepted", { token: await authService.issueResetToken(user) }));
  } catch (error) {
    next(error);
  }
}

/** New patients create their own account from the app. */
export async function signUp(request, response, next) {
  try {
    const user = await signupService.signUp(request.body);
    response.status(201).json(apiResponse("Welcome! Your account is ready", await authService.createSession(user, contextOf(request))));
  } catch (error) {
    next(error);
  }
}

export async function resetPassword(request, response, next) {
  try {
    const result = await authService.resetPassword(request.body);
    response.json(apiResponse("Password reset successful", result));
  } catch (error) {
    next(error);
  }
}

export async function changePassword(request, response, next) {
  try {
    const result = await authService.changePassword(request.user.sub, request.body);
    response.json(apiResponse("Password changed successfully", result));
  } catch (error) {
    next(error);
  }
}

export async function getProfile(request, response, next) {
  try {
    const sessions = await authService.listSessions(request.user.sub);
    response.json(
      apiResponse("Profile fetched successfully", {
        user: {
          ...request.user,
          tenant: request.tenant,
          sessionsCount: sessions.length,
        },
      }),
    );
  } catch (error) {
    next(error);
  }
}

export async function listSessions(request, response, next) {
  try {
    const result = await authService.listSessions(request.user.sub);
    response.json(apiResponse("Sessions fetched successfully", result));
  } catch (error) {
    next(error);
  }
}

export async function revokeSession(request, response, next) {
  try {
    const result = await authService.revokeSession(request.user.sub, request.params.sessionId);
    response.json(apiResponse("Session revoked successfully", result));
  } catch (error) {
    next(error);
  }
}

export async function revokeOtherSessions(request, response, next) {
  try {
    const result = await authService.revokeOtherSessions(request.user.sub, request.user.sessionId);
    response.json(apiResponse("Other sessions revoked successfully", result));
  } catch (error) {
    next(error);
  }
}

/*
 * The signed-in user's app language (screens, reminders, notifications).
 * Stored with their notification preferences, so every device and every
 * server message uses the same language.
 */
export async function getMyLanguage(request, response, next) {
  try {
    const preference = await notificationPreferenceService.getForUser(request.user.sub);
    response.json(
      apiResponse("Your language", {
        language: preference.preferredLanguage || DEFAULT_LANGUAGE,
        chosen: Boolean(preference.languageChosenAt),
        available: LANGUAGE_CODES,
      }),
    );
  } catch (error) {
    next(error);
  }
}

export async function setMyLanguage(request, response, next) {
  try {
    const { language } = z
      .object({ language: z.enum(LANGUAGE_CODES, { errorMap: () => ({ message: "Choose a language from the list" }) }) })
      .parse(request.body || {});
    await notificationPreferenceService.updateForUser(request.user.sub, { preferredLanguage: language, languageChosenAt: new Date() });
    response.json(apiResponse("Language saved", { language, chosen: true }));
  } catch (error) {
    next(error);
  }
}

/** Display settings (theme, motion, welcome screen, sidebar) for the signed-in person. */
export async function getMyDisplaySettings(request, response, next) {
  try {
    response.json(apiResponse("Display settings", await userSettingService.get(request.user.sub)));
  } catch (error) {
    next(error);
  }
}

export async function setMyDisplaySettings(request, response, next) {
  try {
    response.json(apiResponse("Display settings saved", await userSettingService.update(request.user.sub, request.body)));
  } catch (error) {
    next(error);
  }
}
