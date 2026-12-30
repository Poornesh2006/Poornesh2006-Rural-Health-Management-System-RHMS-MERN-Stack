import { Router } from "express";
import {
  getMyLanguage,
  getMyDisplaySettings,
  setMyDisplaySettings,
  setMyLanguage,
  changePassword,
  loginWithCode,
  requestCode,
  signUp,
  verifyResetCode,
  getProfile,
  listSessions,
  login,
  logout,
  refreshToken,
  revokeOtherSessions,
  revokeSession,
  resetPassword,
} from "../../controllers/auth.controller.js";
import { requireAuth } from "../../middlewares/auth.js";
import { createRateLimiter } from "../../middlewares/rate-limit.js";

const FIFTEEN_MINUTES = 15 * 60 * 1000;
// Per account: stops password guessing against one login.
const loginPerAccount = createRateLimiter({
  name: "login-account",
  limit: 8,
  windowMs: FIFTEEN_MINUTES,
  key: (request) => `${request.ip}:${String(request.body?.email || "").trim().toLowerCase()}`,
  message: "Too many sign-in attempts. Please wait 15 minutes and try again.",
});
// Per network: generous, because a whole clinic often shares one IP address.
const loginPerNetwork = createRateLimiter({ name: "login-ip", limit: 100, windowMs: FIFTEEN_MINUTES, key: (request) => request.ip });

// Each code can cost the clinic an SMS, and nobody should be flooded with them.
const codePerPerson = createRateLimiter({
  name: "code-request",
  limit: 5,
  windowMs: FIFTEEN_MINUTES,
  key: (request) => String(request.body?.identifier || "").trim().toLowerCase(),
  message: "Too many codes requested. Please wait 15 minutes and try again.",
});

export const authRouter = Router();

authRouter.post("/login", loginPerNetwork, loginPerAccount, login);
authRouter.post("/refresh", refreshToken);
authRouter.post("/logout", logout);
authRouter.post("/code", loginPerNetwork, codePerPerson, requestCode);
authRouter.post("/login-code", loginPerNetwork, loginWithCode);
authRouter.post("/reset-code", loginPerNetwork, verifyResetCode);
authRouter.post("/reset-password", loginPerNetwork, resetPassword);
authRouter.post("/signup", loginPerNetwork, signUp);
authRouter.get("/profile", requireAuth, getProfile);
authRouter.get("/language", requireAuth, getMyLanguage);
authRouter.put("/language", requireAuth, setMyLanguage);
authRouter.get("/display-settings", requireAuth, getMyDisplaySettings);
authRouter.put("/display-settings", requireAuth, setMyDisplaySettings);
authRouter.post("/change-password", requireAuth, changePassword);
authRouter.get("/sessions", requireAuth, listSessions);
authRouter.delete("/sessions/:sessionId", requireAuth, revokeSession);
authRouter.post("/sessions/revoke-others", requireAuth, revokeOtherSessions);
