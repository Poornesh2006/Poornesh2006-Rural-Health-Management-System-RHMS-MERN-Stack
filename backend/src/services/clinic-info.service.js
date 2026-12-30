import { env } from "../config/env.js";
import { z } from "zod";
import { auditService } from "./audit.service.js";
import { Facility } from "../models/facility.model.js";

/* The main clinic's contact details, used in messages, receipts and public pages. Cached for a minute. */
/** One line: "School, Village, Krishnagiri District, Tamil Nadu 635 000, India". Empty parts are left out. */
export function formatAddress(address) {
  const { line2, line1, village, block, district, state, pinCode, country } = address || {};
  const districtName = district && !/district$/i.test(district) ? `${district} District` : district;
  return [line2, line1, village, block, districtName, [state, pinCode].filter(Boolean).join(" "), country].filter(Boolean).join(", ");
}

const CACHE_MS = 60000;
let cached = null;
let cachedAt = 0;

export async function getClinicInfo() {
  if (cached && Date.now() - cachedAt < CACHE_MS) return cached;
  const facility = await Facility.findOne({ activeStatus: { $ne: false } }).sort({ createdAt: 1 }).lean();
  const address = facility?.address || {};
  cached = {
    id: facility ? String(facility._id) : "",
    name: facility?.name || env.facilityName,
    shortName: facility?.shortName || facility?.name || env.facilityName,
    address: formatAddress(address),
    // For a map search when no exact position is saved.
    mapQuery: [address.village, address.district, address.state].filter(Boolean).join(", "),
    contactPhone: facility?.phone || "",
    contactEmail: facility?.email || "",
    workingHours: facility?.workingHours || "",
    upiId: facility?.upiId || "",
    latitude: facility?.latitude ?? null,
    longitude: facility?.longitude ?? null,
  };
  cachedAt = Date.now();
  return cached;
}

const text = (max) => z.string().trim().max(max).optional();
const detailsSchema = z.object({
  name: z.string().trim().min(3, "Enter the clinic's name").max(120).optional(),
  shortName: text(40),
  phone: text(20),
  email: z.string().trim().email("Enter a valid email address").optional().or(z.literal("")),
  workingHours: text(60),
  upiId: z.string().trim().regex(/^[\w.-]{2,}@[a-zA-Z]{2,}$/, "Enter a UPI ID like clinic@bank").optional().or(z.literal("")),
  latitude: z.coerce.number().min(-90).max(90).nullish(),
  longitude: z.coerce.number().min(-180).max(180).nullish(),
  address: z.object({ line1: text(120), line2: text(80), village: text(80), block: text(80), district: text(80), state: text(80), pinCode: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit PIN code").optional().or(z.literal("")), country: text(60) }).optional(),
});

/** Admins: the same details field by field, for the settings form. */
export async function getClinicSettings() {
  const facility = await Facility.findOne({ activeStatus: { $ne: false } }).sort({ createdAt: 1 }).lean();
  const address = facility?.address || {};
  return {
    ...Object.fromEntries(["name", "shortName", "phone", "email", "workingHours", "upiId"].map((key) => [key, facility?.[key] || ""])),
    latitude: facility?.latitude ?? "",
    longitude: facility?.longitude ?? "",
    address: Object.fromEntries(["line1", "line2", "village", "block", "district", "state", "pinCode", "country"].map((key) => [key, address[key] || ""])),
  };
}

/** Admins: the details shown on the website, messages and receipts. */
export async function updateClinicDetails(body, actor) {
  const { address, ...input } = detailsSchema.parse(body || {});
  const facility = await Facility.findOne({ activeStatus: { $ne: false } }).sort({ createdAt: 1 });
  if (!facility) throw Object.assign(new Error("No clinic has been set up yet"), { statusCode: 404 });
  Object.assign(facility, input);
  if (address) facility.address = { ...facility.toObject().address, ...address };
  await facility.save();
  cached = null;
  await auditService.record({ actor, action: "clinic_details_updated", resourceType: "facility", resourceId: facility.facilityCode, metadata: { fields: Object.keys(body || {}) } });
  return getClinicInfo();
}
