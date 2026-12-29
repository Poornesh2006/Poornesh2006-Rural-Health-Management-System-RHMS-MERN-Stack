/*
 * Family accounts: one patient-app user (the "family manager") looks after
 * family members' records and reminders.
 */

/** How the member is related to the manager (the manager's point of view). */
export const FAMILY_RELATIONS = ["mother", "father", "spouse", "son", "daughter", "grandmother", "grandfather", "sibling", "other"];

/**
 * pending  — waiting for the member (or clinic staff) to allow it
 * active   — the manager can see and manage the member
 * declined — the member or staff said no
 * removed  — ended by the manager, the member or staff
 */
export const FAMILY_LINK_STATUSES = ["pending", "active", "declined", "removed"];

/** Keeps one account from collecting many records. */
export const MAX_FAMILY_MEMBERS = 8;

/** Request header the patient app sends to act for a family member. */
export const PATIENT_CONTEXT_HEADER = "x-patient-id";
