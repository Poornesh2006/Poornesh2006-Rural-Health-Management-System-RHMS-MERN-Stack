import { apiResponse } from "./api-response.js";

/** Wraps a service call as a route handler: handle("Bills", (request) => billing.list(request.query)). */
export const handle = (message, action, status = 200) =>
  async function handler(request, response, next) {
    try {
      response.status(status).json(apiResponse(message, await action(request)));
    } catch (error) {
      next(error);
    }
  };

/** Same for documents: the action returns { buffer, fileName }. */
export const handlePdf = (action) =>
  async function pdfHandler(request, response, next) {
    try {
      const { buffer, fileName } = await action(request);
      response.setHeader("Content-Type", "application/pdf");
      response.setHeader("Content-Disposition", `inline; filename="${fileName}"`);
      response.setHeader("Cache-Control", "private, no-store");
      response.send(buffer);
    } catch (error) {
      next(error);
    }
  };
