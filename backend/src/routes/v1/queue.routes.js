import { Router } from "express";
import {
  changeQueuePriority,
  callNext,
  listPublicQueue,
  listQueue,
  updateQueueStatus,
} from "../../controllers/queue.controller.js";
import { ROLES } from "../../constants/roles.js";
import { requireAuth, requireRoles, requireStaff } from "../../middlewares/auth.js";
import { receptionService } from "../../services/reception.service.js";
import { handle } from "../../utils/handle.js";

export const queueRouter = Router();

queueRouter.get("/public", listPublicQueue);
queueRouter.use(requireAuth, requireStaff);
queueRouter.get("/", listQueue);
// Front desk: scan a card, register a walk-in.
const frontDesk = requireRoles(ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.DOCTOR, ROLES.NURSE, ROLES.HEALTH_WORKER);
queueRouter.get("/lookup", frontDesk, handle("Patient found", (request) => receptionService.lookup(request.query.code)));
queueRouter.get("/doctors-today", frontDesk, handle("Doctors today", () => receptionService.doctorsToday()));
queueRouter.post("/walk-in", frontDesk, handle("Token given", (request) => receptionService.walkIn(request.body, request.user), 201));
queueRouter.post("/call-next", frontDesk, callNext);
queueRouter.post("/:queueEntryId/status", frontDesk, updateQueueStatus);
queueRouter.post("/:queueEntryId/priority", frontDesk, changeQueuePriority);
