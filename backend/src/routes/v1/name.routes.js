import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.js";
import { namesService } from "../../services/names.service.js";
import { handle } from "../../utils/handle.js";

/** Tamil spellings of the names on the screen, for people using the app in Tamil. */
export const nameRouter = Router();
nameRouter.post("/", requireAuth, handle("Names", (request) => namesService.lookup(request.body, request.user)));
