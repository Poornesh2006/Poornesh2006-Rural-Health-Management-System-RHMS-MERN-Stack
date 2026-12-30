export const ROLES = {
  ADMIN: "admin",
  DOCTOR: "doctor",
  NURSE: "nurse",
  RECEPTIONIST: "receptionist",
  PHARMACIST: "pharmacist",
  LAB_TECHNICIAN: "lab_technician",
  HEALTH_WORKER: "health_worker",
  PATIENT: "patient",
};

/** Clinic staff. Patients are deliberately excluded. */
/** Staff who may upload patient reports (lab results, scans, letters). */
export const REPORT_UPLOADERS = [ROLES.ADMIN, ROLES.DOCTOR, ROLES.LAB_TECHNICIAN, ROLES.RECEPTIONIST, ROLES.NURSE, ROLES.HEALTH_WORKER];

export const STAFF_ROLES = [
  ROLES.ADMIN,
  ROLES.DOCTOR,
  ROLES.NURSE,
  ROLES.RECEPTIONIST,
  ROLES.PHARMACIST,
  ROLES.LAB_TECHNICIAN,
  ROLES.HEALTH_WORKER,
];

/** Staff allowed to create / reset a patient's app login. */
export const PATIENT_ACCOUNT_MANAGERS = [ROLES.ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST];
