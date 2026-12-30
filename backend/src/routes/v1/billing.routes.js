import { Router } from "express";
import { ROLES } from "../../constants/roles.js";
import { requireAuth, requireRoles } from "../../middlewares/auth.js";
import { billingService as billing } from "../../services/billing.service.js";
import { handle, handlePdf } from "../../utils/handle.js";
import { requestLanguage } from "../../utils/i18n.js";

/* Bills: the front desk, pharmacy and admins. Only admins change the price list or cancel a bill. */
export const billingRouter = Router();
const adminOnly = requireRoles(ROLES.ADMIN);

billingRouter.use(requireAuth, requireRoles(ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.PHARMACIST));
billingRouter.get("/prices", handle("Price list", () => billing.listPrices()));
billingRouter.post("/prices", adminOnly, handle("Price saved", (request) => billing.savePrice(null, request.body, request.user), 201));
billingRouter.put("/prices/:id", adminOnly, handle("Price saved", (request) => billing.savePrice(request.params.id, request.body, request.user)));

billingRouter.get("/summary", handle("Billing summary", () => billing.summary()));
billingRouter.get("/invoices", handle("Bills", (request) => billing.list(request.query)));
billingRouter.post("/invoices", handle("Bill saved", (request) => billing.create(request.body, request.user, request.tenant), 201));
billingRouter.get("/invoices/:id", handle("Bill", (request) => billing.get(request.params.id)));
billingRouter.get("/invoices/:id/pdf", handlePdf((request) => billing.pdf(request.params.id, null, requestLanguage(request))));
billingRouter.post("/invoices/:id/payments", handle("Payment saved", (request) => billing.addPayment(request.params.id, request.body, request.user), 201));
billingRouter.post("/invoices/:id/cancel", adminOnly, handle("Bill cancelled", (request) => billing.cancel(request.params.id, request.body, request.user)));
