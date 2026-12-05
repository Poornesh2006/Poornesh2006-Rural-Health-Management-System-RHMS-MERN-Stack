import { PATIENT_CONTEXT_HEADER } from "../constants/family.js";
import { auditService } from "../services/audit.service.js";
import { familyService } from "../services/family.service.js";

/*
 * Lets a family manager act for a family member on the patient-app API.
 *
 * The app sends `X-Patient-Id: <member's patient ID>`. Without the header (or
 * with the user's own ID) nothing changes. With another ID, the request goes
 * ahead ONLY if this user has an active family link to that patient; otherwise
 * it is refused with 403. The result is stored on request.patientContext and
 * read by loadOwnPatient(), so every /me handler gets the check for free.
 */

// Reads are audited at most once per manager/member pair in this window.
const READ_AUDIT_WINDOW_MS = 30 * 60 * 1000;
const lastReadAudit = new Map();

function forbidden() {
  const error = new Error("You don't have access to this family member's record.");
  error.statusCode = 403;
  return error;
}

export async function resolvePatientContext(request, _response, next) {
  try {
    const wanted = String(request.get(PATIENT_CONTEXT_HEADER) || "").trim();
    if (!wanted) return next();

    const found = await familyService.findManagedPatient(request.user.sub, wanted);
    if (!found) {
      // Own record sent explicitly: fine. Anything else: no access.
      if (request.user.patientRef) {
        const self = await familyService.findOwnPatientId(request.user.patientRef);
        if (self === wanted) return next();
      }
      return next(forbidden());
    }

    request.patientContext = {
      patientRef: String(found.patient._id),
      patientId: found.patient.patientId,
      viaFamily: true,
      linkId: String(found.link._id),
    };

    // Audit trail: every change, and reads once per half hour.
    const key = `${request.user.sub}|${found.patient._id}`;
    const isRead = request.method === "GET";
    const now = Date.now();
    if (!isRead || now - (lastReadAudit.get(key) || 0) > READ_AUDIT_WINDOW_MS) {
      if (isRead) lastReadAudit.set(key, now);
      await auditService.record({
        actor: request.user,
        action: isRead ? "family_proxy_view" : "family_proxy_change",
        resourceType: "patient",
        resourceId: found.patient.patientId,
        metadata: { method: request.method, path: request.originalUrl.split("?")[0], linkId: String(found.link._id) },
        ipAddress: request.ip,
      });
    }
    return next();
  } catch (error) {
    return next(error);
  }
}
