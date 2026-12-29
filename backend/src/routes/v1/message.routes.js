import { Router } from "express";
import { ROLES } from "../../constants/roles.js";
import { requireAuth, requireRoles } from "../../middlewares/auth.js";
import { messageCenterService as center } from "../../services/message-center.service.js";
import { notificationTemplateService as templates } from "../../services/notification-template.service.js";
import { handle } from "../../utils/handle.js";

/* Message Center: admins only, because it shows who was contacted and what was said. */
export const messageRouter = Router();

messageRouter.use(requireAuth, requireRoles(ROLES.ADMIN));
messageRouter.get("/", handle("Messages", (request) => center.list(request.query)));
messageRouter.get("/stats", handle("Message figures", () => center.stats()));
messageRouter.get("/channels", handle("Channels", () => center.channels()));

messageRouter.get("/templates", handle("Templates", () => templates.list()));
messageRouter.put("/templates/:id", handle("Template saved", (request) => templates.update(request.params.id, request.body, request.user)));
messageRouter.post("/templates/:id/restore", handle("Original wording restored", (request) => templates.restore(request.params.id, request.user)));

messageRouter.get("/audience", handle("Audience", () => center.audienceOptions()));
messageRouter.get("/campaigns", handle("Announcements", () => center.listCampaigns()));
messageRouter.post("/campaigns", handle("Announcement saved", (request) => center.createCampaign(request.body, request.user), 201));
messageRouter.post("/campaigns/:id/cancel", handle("Announcement cancelled", (request) => center.cancelCampaign(request.params.id, request.user)));

messageRouter.get("/blocks", handle("Do-not-contact list", () => center.listBlocks()));
messageRouter.post("/blocks", handle("Added", (request) => center.addBlock(request.body, request.user), 201));
messageRouter.delete("/blocks/:id", handle("Removed", (request) => center.removeBlock(request.params.id, request.user)));

messageRouter.post("/:id/resend", handle("Message queued again", (request) => center.resend(request.params.id, request.user)));
