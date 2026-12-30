/*
 * Navigation and screen access — the single source of truth.
 *
 * Every screen lists the roles allowed to open it. The sidebar, mobile tab
 * bar, command palette, quick actions and the router guards all read from
 * here, so a role only ever sees (and can only open) its own screens.
 *
 * Roles: admin, doctor, nurse, receptionist, pharmacist, lab_technician, health_worker
 * (clinic staff) and patient (the patient app — own records only).
 * The backend still enforces its own permissions; this is for a clean UI.
 */
import {
  FiActivity,
  FiAlertTriangle,
  FiBell,
  FiCalendar,
  FiCheckSquare,
  FiClipboard,
  FiCamera,
  FiCpu,
  FiCreditCard,
  FiDatabase,
  FiDroplet,
  FiFileText,
  FiGitBranch,
  FiHeart,
  FiBarChart2,
  FiHelpCircle,
  FiHome,
  FiInfo,
  FiLayers,
  FiList,
  FiMapPin,
  FiMail,
  FiMonitor,
  FiPackage,
  FiRepeat,
  FiSearch,
  FiSettings,
  FiShield,
  FiSmartphone,
  FiStar,
  FiUserCheck,
  FiUserPlus,
  FiUsers,
} from "react-icons/fi";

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

const { ADMIN, DOCTOR, NURSE, RECEPTIONIST, PHARMACIST, LAB_TECHNICIAN, HEALTH_WORKER, PATIENT } = ROLES;
/** All clinic staff (no patients). */
const ALL = [ADMIN, DOCTOR, NURSE, RECEPTIONIST, PHARMACIST, LAB_TECHNICIAN, HEALTH_WORKER];
/** Staff and patients. */
const EVERYONE = [...ALL, PATIENT];

/** Human-readable role names (English; Tamil comes from i18n `roles.*`). */
export const ROLE_LABELS = {
  admin: "Administrator",
  doctor: "Doctor",
  nurse: "Nurse",
  receptionist: "Receptionist",
  pharmacist: "Pharmacist",
  lab_technician: "Lab technician",
  health_worker: "Health worker",
  patient: "Patient",
};

/** Every screen in the app with the roles that may open it. */
export const screens = {
  // "/" shows the staff dashboard, or the patient home for patients.
  dashboard: { labelKey: "navigation.dashboard", to: "/", icon: FiHome, roles: EVERYONE },
  // Doctors already get this on "/"; admins open it here to view any doctor's day.
  myRecord: { labelKey: "navigation.myRecord", to: "/my-record", icon: FiFileText, roles: [PATIENT] },
  myHealth: { labelKey: "navigation.myHealth", to: "/my-health", icon: FiHeart, roles: [PATIENT] },
  myAppointments: { labelKey: "navigation.myAppointments", to: "/my-appointments", icon: FiCalendar, roles: [PATIENT] },
  myBills: { labelKey: "navigation.myBills", to: "/my-bills", icon: FiCreditCard, roles: [PATIENT] },
  myFeedback: { labelKey: "navigation.myFeedback", to: "/my-feedback", icon: FiStar, roles: [PATIENT] },
  family: { labelKey: "navigation.family", to: "/family", icon: FiUsers, roles: [PATIENT] },
  doctorDashboard: { labelKey: "navigation.doctorDashboard", to: "/doctor-dashboard", icon: FiClipboard, roles: [ADMIN] },

  patients: { labelKey: "navigation.patients", to: "/patients", icon: FiUsers, roles: ALL },
  registerPatient: { labelKey: "navigation.registerPatient", to: "/patients/register", icon: FiUserPlus, roles: [ADMIN, DOCTOR, NURSE, RECEPTIONIST, HEALTH_WORKER] },
  visitHistory: { labelKey: "navigation.visitHistory", to: "/patients/visits", icon: FiClipboard, roles: [ADMIN, DOCTOR, NURSE, RECEPTIONIST] },

  appointments: { labelKey: "navigation.appointments", to: "/appointments", icon: FiCalendar, roles: [ADMIN, DOCTOR, NURSE, RECEPTIONIST] },
  calendar: { labelKey: "navigation.calendar", to: "/appointments/calendar", icon: FiCalendar, roles: [ADMIN, DOCTOR, NURSE, RECEPTIONIST] },
  queue: { labelKey: "navigation.queue", to: "/appointments/queue", icon: FiList, roles: [ADMIN, DOCTOR, NURSE, RECEPTIONIST] },
  waitingDisplay: { labelKey: "navigation.publicQueue", to: "/appointments/waiting", icon: FiMonitor, roles: [ADMIN, DOCTOR, NURSE, RECEPTIONIST] },

  checkIn: { labelKey: "navigation.checkIn", to: "/check-in", icon: FiCamera, roles: [ADMIN, DOCTOR, NURSE, RECEPTIONIST, HEALTH_WORKER] },
  billing: { labelKey: "navigation.billing", to: "/billing", icon: FiCreditCard, roles: [ADMIN, RECEPTIONIST, PHARMACIST] },

  consultation: { labelKey: "navigation.consultation", to: "/doctors", icon: FiClipboard, roles: [ADMIN, DOCTOR] },
  pharmacy: { labelKey: "navigation.pharmacy", to: "/pharmacy", icon: FiPackage, roles: [ADMIN, DOCTOR, PHARMACIST] },
  laboratory: { labelKey: "navigation.laboratory", to: "/laboratory", icon: FiDroplet, roles: [ADMIN, DOCTOR, LAB_TECHNICIAN] },
  vaccination: { labelKey: "navigation.vaccination", to: "/vaccination", icon: FiShield, roles: [ADMIN, DOCTOR, NURSE, HEALTH_WORKER] },
  referrals: { labelKey: "navigation.referrals", to: "/referrals", icon: FiGitBranch, roles: [ADMIN, DOCTOR] },

  todayAtPhc: { labelKey: "navigation.todayAtPhc", to: "/operations", icon: FiHome, roles: [ADMIN, DOCTOR, NURSE, RECEPTIONIST, HEALTH_WORKER] },
  households: { labelKey: "navigation.households", to: "/operations/households", icon: FiLayers, roles: [ADMIN, HEALTH_WORKER] },
  followUps: { labelKey: "navigation.followUpBoard", to: "/operations/follow-ups", icon: FiCheckSquare, roles: [ADMIN, DOCTOR, NURSE, HEALTH_WORKER] },
  handovers: { labelKey: "navigation.shiftHandovers", to: "/operations/handovers", icon: FiRepeat, roles: [ADMIN, DOCTOR, NURSE, RECEPTIONIST, PHARMACIST, LAB_TECHNICIAN, HEALTH_WORKER] },
  alerts: { labelKey: "navigation.alertCenter", to: "/operations/alerts", icon: FiAlertTriangle, roles: [ADMIN, DOCTOR] },
  outreach: { labelKey: "navigation.villageHealth", to: "/outreach", icon: FiMapPin, roles: [ADMIN, HEALTH_WORKER] },
  verification: { labelKey: "navigation.verification", to: "/operations/verification", icon: FiSearch, roles: [ADMIN, RECEPTIONIST] },

  reports: { labelKey: "navigation.reports", to: "/reports", icon: FiFileText, roles: ALL },
  analytics: { labelKey: "navigation.analytics", to: "/analytics", icon: FiActivity, roles: [ADMIN, DOCTOR] },

  clinicInsights: { labelKey: "navigation.clinicInsights", to: "/insights", icon: FiBarChart2, roles: [ADMIN] },
  feedback: { labelKey: "navigation.feedback", to: "/feedback", icon: FiStar, roles: [ADMIN, DOCTOR] },
  messages: { labelKey: "navigation.messages", to: "/messages", icon: FiMail, roles: [ADMIN] },
  staff: { labelKey: "navigation.staff", to: "/staff", icon: FiUserCheck, roles: [ADMIN] },

  platform: { labelKey: "navigation.platform", to: "/platform", icon: FiDatabase, roles: [ADMIN] },
  aiGovernance: { labelKey: "navigation.aiGovernance", to: "/ai-governance", icon: FiCpu, roles: [ADMIN, DOCTOR] },
  devices: { labelKey: "navigation.devices", to: "/devices", icon: FiSmartphone, roles: [ADMIN] },
  reminders: { labelKey: "navigation.reminders", to: "/reminders", icon: FiBell, roles: [ADMIN, DOCTOR] },

  notifications: { labelKey: "common.notifications", to: "/notifications", icon: FiBell, roles: EVERYONE },
  settings: { labelKey: "common.settings", to: "/settings", icon: FiSettings, roles: EVERYONE },
  help: { labelKey: "common.helpCenter", to: "/help", icon: FiHelpCircle, roles: EVERYONE },
  about: { labelKey: "navigation.aboutProject", to: "/about-project", icon: FiInfo, roles: ALL },
};

/** Sidebar sections, in order. Empty sections are hidden for a role. */
export const appNavigation = [
  { labelKey: "navigation.home", children: [screens.dashboard, screens.myHealth, screens.myRecord, screens.myAppointments, screens.myBills, screens.myFeedback, screens.family, screens.doctorDashboard] },
  { labelKey: "navigation.patients", children: [screens.patients, screens.registerPatient, screens.visitHistory] },
  { labelKey: "navigation.frontDesk", children: [screens.checkIn, screens.appointments, screens.calendar, screens.queue, screens.waitingDisplay, screens.billing] },
  { labelKey: "navigation.clinicalServices", children: [screens.consultation, screens.pharmacy, screens.laboratory, screens.vaccination, screens.referrals] },
  {
    labelKey: "navigation.community",
    children: [screens.todayAtPhc, screens.followUps, screens.households, screens.outreach, screens.handovers, screens.alerts, screens.verification],
  },
  { labelKey: "navigation.insights", children: [screens.clinicInsights, screens.reports, screens.analytics, screens.feedback] },
  { labelKey: "navigation.administration", children: [screens.messages, screens.reminders, screens.staff, screens.platform, screens.aiGovernance, screens.devices] },
];

/** Shown at the bottom of the sidebar for everyone. */
export const utilityNavigation = [screens.notifications, screens.settings, screens.help, screens.about];

/** The 4 most-used screens per role — the phone bottom tab bar. */
const MOBILE_TABS = {
  admin: [screens.dashboard, screens.patients, screens.messages, screens.clinicInsights],
  doctor: [screens.dashboard, screens.queue, screens.consultation, screens.patients],
  nurse: [screens.dashboard, screens.queue, screens.patients, screens.vaccination],
  receptionist: [screens.dashboard, screens.checkIn, screens.appointments, screens.queue],
  pharmacist: [screens.dashboard, screens.pharmacy, screens.patients, screens.reports],
  lab_technician: [screens.dashboard, screens.laboratory, screens.patients, screens.reports],
  health_worker: [screens.dashboard, screens.patients, screens.vaccination, screens.followUps],
  // Notifications stay reachable from the bell in the header.
  patient: [screens.dashboard, screens.myAppointments, screens.myRecord, screens.myHealth],
};

/** Quick actions on the dashboard, per role (max 4). */
const QUICK_ACTIONS = {
  admin: [screens.appointments, screens.clinicInsights, screens.messages, screens.billing],
  doctor: [screens.queue, screens.consultation, screens.laboratory, screens.followUps],
  nurse: [screens.checkIn, screens.queue, screens.vaccination, screens.followUps],
  receptionist: [screens.registerPatient, screens.appointments, screens.queue, screens.waitingDisplay],
  pharmacist: [screens.pharmacy, screens.billing, screens.patients, screens.handovers],
  lab_technician: [screens.laboratory, screens.patients, screens.handovers, screens.reports],
  health_worker: [screens.registerPatient, screens.vaccination, screens.followUps, screens.households],
};

export function canAccess(screen, role) {
  return Boolean(screen && role && screen.roles.includes(role));
}

/** Sidebar sections filtered to what this role can open. */
export function getNavigationForRole(role) {
  return appNavigation
    .map((group) => ({ ...group, children: group.children.filter((item) => canAccess(item, role)) }))
    .filter((group) => group.children.length);
}

export function getMobileTabs(role) {
  return (MOBILE_TABS[role] || [screens.dashboard, screens.patients, screens.reports, screens.settings]).filter((item) => canAccess(item, role));
}

export function getQuickActions(role) {
  return (QUICK_ACTIONS[role] || []).filter((item) => canAccess(item, role));
}

/** Legacy export kept for older imports — now role-filtered by callers. */
export const quickActionLinks = QUICK_ACTIONS.admin;

/** Flat list of every screen this role can open (for search / command palette). */
export function flattenNavigation(items = appNavigation, role) {
  const flat = [...items.flatMap((item) => (item.children ? item.children : [item])), ...utilityNavigation];
  const unique = [...new Map(flat.map((item) => [item.to, item])).values()];
  return role ? unique.filter((item) => canAccess(item, role)) : unique;
}

/** Finds the screen config whose path matches the current URL (longest match wins). */
export function findScreenByPath(pathname) {
  const all = Object.values(screens);
  return all
    .filter((screen) => (screen.to === "/" ? pathname === "/" : pathname === screen.to || pathname.startsWith(`${screen.to}/`)))
    .sort((a, b) => b.to.length - a.to.length)[0];
}
