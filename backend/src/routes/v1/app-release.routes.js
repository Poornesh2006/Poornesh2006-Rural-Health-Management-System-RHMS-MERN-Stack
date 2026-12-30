import { Router } from "express";
import { requireAuth, requireRoles } from "../../middlewares/auth.js";
import { appReleaseService } from "../../services/app-release.service.js";
import { handle } from "../../utils/handle.js";

/** Administrators: app versions and download links. Everyone reads the newest ones at /public/app-releases. */
export const appReleaseRouter = Router();
appReleaseRouter.use(requireAuth, requireRoles("admin"));
appReleaseRouter.get("/", handle("App versions", () => appReleaseService.list()));
appReleaseRouter.post("/", handle("Version added", (request) => appReleaseService.create(request.body, request.user), 201));
appReleaseRouter.put("/:id", handle("Version saved", (request) => appReleaseService.update(request.params.id, request.body, request.user)));
