import { Router } from "express";
import { createUser, listUsers } from "../../controllers/user.controller.js";
import { userService } from "../../services/user.service.js";
import { handle } from "../../utils/handle.js";
import { requireAuth, requireRoles } from "../../middlewares/auth.js";

export const userRouter = Router();

userRouter.use(requireAuth, requireRoles("admin"));
userRouter.get("/", listUsers);
userRouter.post("/", createUser);
userRouter.patch("/:userId", handle("Staff account saved", (request) => userService.updateUser(request.params.userId, request.body, request.user)));
userRouter.post("/:userId/reset-password", handle("Password changed", (request) => userService.resetPassword(request.params.userId, request.body, request.user)));
