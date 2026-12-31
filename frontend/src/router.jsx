import { lazy, Suspense, useEffect } from "react";
import { createBrowserRouter, Outlet } from "react-router-dom";
import { ProtectedRoute, PublicOnlyRoute, RoleGate } from "./components/auth/RouteGuards";
import { screens } from "./config/navigation";
import { useAuth } from "./context/AuthContext";
import { LoadingBlock } from "./components/ui/Spinner";
import { UpdateNotice } from "./components/install/UpdateNotice";
import { RouteError } from "./components/ui/RouteError";

/** Each page is its own small download, fetched the first time it is opened. */
const page = (load, name) => lazy(() => load().then((module) => ({ default: module[name] })));

const PatientHomePage = page(() => import("./pages/patient/PatientHomePage"), "PatientHomePage");
const PatientSettingsPage = page(() => import("./pages/patient/PatientSettingsPage"), "PatientSettingsPage");
const RemindersPage = page(() => import("./pages/reminders/RemindersPage"), "RemindersPage");
const AppointmentsPage = page(() => import("./pages/appointments/AppointmentsPage"), "AppointmentsPage");
const QueuePage = page(() => import("./pages/appointments/QueuePage"), "QueuePage");
const WaitingQueuePage = page(() => import("./pages/appointments/WaitingQueuePage"), "WaitingQueuePage");
const AnalyticsPage = page(() => import("./pages/analytics/AnalyticsPage"), "AnalyticsPage");
const DashboardPage = page(() => import("./pages/dashboard/DashboardPage"), "DashboardPage");
const DoctorDayPage = page(() => import("./pages/dashboard/DoctorDayPage"), "DoctorDayPage");
const PatientRecordPage = page(() => import("./pages/patient/PatientRecordPage"), "PatientRecordPage");
const PatientAppointmentsPage = page(() => import("./pages/patient/PatientAppointmentsPage"), "PatientAppointmentsPage");
const FamilyPage = page(() => import("./pages/patient/FamilyPage"), "FamilyPage");
const PatientHealthPage = page(() => import("./pages/patient/PatientHealthPage"), "PatientHealthPage");
const AppShell = page(() => import("./layouts/AppShell"), "AppShell");
const LoginPage = page(() => import("./pages/auth/LoginPage"), "LoginPage");
const ConsultationPage = page(() => import("./pages/doctors/ConsultationPage"), "ConsultationPage");
const LaboratoryPage = page(() => import("./pages/laboratory/LaboratoryPage"), "LaboratoryPage");
const AiGovernancePage = page(() => import("./pages/system/AiGovernancePage"), "AiGovernancePage");
const AboutProjectPage = page(() => import("./pages/system/AboutProjectPage"), "AboutProjectPage");
const DevicesPage = page(() => import("./pages/system/DevicesPage"), "DevicesPage");
const HelpCenterPage = page(() => import("./pages/system/HelpCenterPage"), "HelpCenterPage");
const NotificationsPage = page(() => import("./pages/system/NotificationsPage"), "NotificationsPage");
const AlertCenterPage = page(() => import("./pages/system/OperationsWorkbenchPage"), "AlertCenterPage");
const CommandCenterPage = page(() => import("./pages/system/OperationsWorkbenchPage"), "CommandCenterPage");
const DocumentVerificationPage = page(() => import("./pages/system/OperationsWorkbenchPage"), "DocumentVerificationPage");
const FollowUpBoardPage = page(() => import("./pages/system/OperationsWorkbenchPage"), "FollowUpBoardPage");
const HouseholdsPage = page(() => import("./pages/system/OperationsWorkbenchPage"), "HouseholdsPage");
const PublicVerificationPage = page(() => import("./pages/system/OperationsWorkbenchPage"), "PublicVerificationPage");
const ShiftHandoverPage = page(() => import("./pages/system/OperationsWorkbenchPage"), "ShiftHandoverPage");
const OutreachPage = page(() => import("./pages/system/OutreachPage"), "OutreachPage");
const PlatformPage = page(() => import("./pages/system/PlatformPage"), "PlatformPage");
const ReferralsPage = page(() => import("./pages/system/ReferralsPage"), "ReferralsPage");
const SettingsPage = page(() => import("./pages/system/SettingsPage"), "SettingsPage");
const NotFoundPage = page(() => import("./pages/system/StatusPages"), "NotFoundPage");
const AccessDeniedPage = page(() => import("./pages/system/StatusPages"), "AccessDeniedPage");
const LoadingPage = page(() => import("./pages/system/StatusPages"), "LoadingPage");
const PharmacyPage = page(() => import("./pages/pharmacy/PharmacyPage"), "PharmacyPage");
const CalendarPage = page(() => import("./pages/appointments/CalendarPage"), "CalendarPage");
const RegisterPatientPage = page(() => import("./pages/patients/RegisterPatientPage"), "RegisterPatientPage");
const VisitHistoryPage = page(() => import("./pages/visits/VisitHistoryPage"), "VisitHistoryPage");
const PatientListPage = page(() => import("./pages/patients/PatientListPage"), "PatientListPage");
const PatientDetailsPage = page(() => import("./pages/patients/PatientDetailsPage"), "PatientDetailsPage");
const ReportsPage = page(() => import("./pages/reports/ReportsPage"), "ReportsPage");
const VaccinationPage = page(() => import("./pages/vaccination/VaccinationPage"), "VaccinationPage");
const ForgotPasswordPage = page(() => import("./pages/auth/ForgotPasswordPage"), "ForgotPasswordPage");
const SignUpPage = page(() => import("./pages/auth/SignUpPage"), "SignUpPage");
const MessageChoicesPage = page(() => import("./pages/public/MessageChoicesPage"), "MessageChoicesPage");
const AboutPage = page(() => import("./pages/public/InfoPages"), "AboutPage");
const DownloadPage = page(() => import("./pages/public/DownloadPage"), "DownloadPage");
const PrivacyPage = page(() => import("./pages/public/InfoPages"), "PrivacyPage");
const TermsPage = page(() => import("./pages/public/InfoPages"), "TermsPage");
const MessageCenterPage = page(() => import("./pages/messages/MessageCenterPage"), "MessageCenterPage");
const BillingPage = page(() => import("./pages/billing/BillingPage"), "BillingPage");
const CheckInPage = page(() => import("./pages/reception/CheckInPage"), "CheckInPage");
const ReceptionDashboardPage = page(() => import("./pages/reception/ReceptionDashboardPage"), "ReceptionDashboardPage");
const ClinicInsightsPage = page(() => import("./pages/insights/ClinicInsightsPage"), "ClinicInsightsPage");
const FeedbackPage = page(() => import("./pages/feedback/FeedbackPage"), "FeedbackPage");
const StaffPage = page(() => import("./pages/staff/StaffPage"), "StaffPage");
const PatientBillsPage = page(() => import("./pages/patient/PatientBillsPage"), "PatientBillsPage");
const PatientFeedbackPage = page(() => import("./pages/patient/PatientFeedbackPage"), "PatientFeedbackPage");

/** "/" — patients get their own home, doctors their day, the front desk its own board, other staff the clinic dashboard. */
function HomePage() {
  const { isPatient, user } = useAuth();
  if (isPatient) return <PatientHomePage />;
  if (user?.role === "doctor") return <DoctorDayPage />;
  return user?.role === "receptionist" ? <ReceptionDashboardPage /> : <DashboardPage />;
}

/** Patients get their own settings (reminders); staff get the system settings page. */
function SettingsRoute() {
  const { isPatient } = useAuth();
  return isPatient ? <PatientSettingsPage /> : <SettingsPage />;
}

/** Wraps a page so only the roles allowed for that screen can open it. */
function gate(screenKey, element) {
  return <RoleGate screen={screens[screenKey]}>{element}</RoleGate>;
}

/** Around every route: a loading mark while a page downloads, and a friendly error screen. */
function Root() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <UpdateNotice />
      <Outlet />
    </Suspense>
  );
}

/** "/guide" or a page in it typed without the last slash: hand over to the guide, which is outside the app. */
function ToGuide() {
  const canLeave = !window.location.pathname.endsWith("/");
  useEffect(() => {
    if (canLeave) window.location.replace(`${window.location.pathname}/${window.location.hash}`);
  }, [canLeave]);
  return canLeave ? <LoadingBlock /> : <NotFoundPage />;
}

const routes = [
  { path: "/signup", element: (
      <PublicOnlyRoute>
        <SignUpPage />
      </PublicOnlyRoute>
    ) },
  { path: "/forgot-password", element: (
      <PublicOnlyRoute>
        <ForgotPasswordPage />
      </PublicOnlyRoute>
    ) },
  { path: "/about", element: <AboutPage /> },
  { path: "/guide/*", element: <ToGuide /> },
  { path: "/download", element: <DownloadPage /> },
  { path: "/privacy", element: <PrivacyPage /> },
  { path: "/terms", element: <TermsPage /> },
  { path: "/stop/:token", element: <MessageChoicesPage /> },
  {
    path: "/login",
    element: (
      <PublicOnlyRoute>
        <LoginPage />
      </PublicOnlyRoute>
    ),
  },
  {
    path: "/access-denied",
    element: <AccessDeniedPage />,
  },
  {
    path: "/display",
    element: <WaitingQueuePage publicMode />,
  },
  {
    path: "/verify/:publicToken",
    element: <PublicVerificationPage />,
  },
  {
    path: "/loading",
    element: <LoadingPage />,
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: "/",
        element: <AppShell />,
        children: [
          {
            index: true,
            element: gate("dashboard", <HomePage />),
          },
          {
            path: "patients/register",
            element: gate("registerPatient", <RegisterPatientPage />),
          },
          {
            path: "patients",
            element: gate("patients", <PatientListPage />),
          },
          {
            path: "patients/:patientId",
            element: gate("patients", <PatientDetailsPage />),
          },
          {
            path: "patients/visits",
            element: gate("visitHistory", <VisitHistoryPage />),
          },
          {
            path: "appointments",
            element: gate("appointments", <AppointmentsPage />),
          },
          {
            path: "appointments/calendar",
            element: gate("calendar", <CalendarPage />),
          },
          {
            path: "appointments/queue",
            element: gate("queue", <QueuePage />),
          },
          {
            path: "appointments/waiting",
            element: gate("waitingDisplay", <WaitingQueuePage />),
          },
          {
            path: "doctors",
            element: gate("consultation", <ConsultationPage />),
          },
          {
            path: "pharmacy",
            element: gate("pharmacy", <PharmacyPage />),
          },
          {
            path: "laboratory",
            element: gate("laboratory", <LaboratoryPage />),
          },
          {
            path: "vaccination",
            element: gate("vaccination", <VaccinationPage />),
          },
          {
            path: "reports",
            element: gate("reports", <ReportsPage />),
          },
          {
            path: "analytics",
            element: gate("analytics", <AnalyticsPage />),
          },
          {
            path: "about-project",
            element: gate("about", <AboutProjectPage />),
          },
          {
            path: "notifications",
            element: gate("notifications", <NotificationsPage />),
          },
          {
            path: "settings",
            element: gate("settings", <SettingsRoute />),
          },
          {
            path: "help",
            element: gate("help", <HelpCenterPage />),
          },
          {
            path: "platform",
            element: gate("platform", <PlatformPage />),
          },
          {
            path: "referrals",
            element: gate("referrals", <ReferralsPage />),
          },
          {
            path: "ai-governance",
            element: gate("aiGovernance", <AiGovernancePage />),
          },
          {
            path: "devices",
            element: gate("devices", <DevicesPage />),
          },
          {
            path: "outreach",
            element: gate("outreach", <OutreachPage />),
          },
          {
            path: "operations",
            element: gate("todayAtPhc", <CommandCenterPage />),
          },
          {
            path: "operations/households",
            element: gate("households", <HouseholdsPage />),
          },
          {
            path: "operations/follow-ups",
            element: gate("followUps", <FollowUpBoardPage />),
          },
          {
            path: "operations/handovers",
            element: gate("handovers", <ShiftHandoverPage />),
          },
          {
            path: "operations/alerts",
            element: gate("alerts", <AlertCenterPage />),
          },
          {
            path: "operations/verification",
            element: gate("verification", <DocumentVerificationPage />),
          },
          {
            path: "my-record",
            element: gate("myRecord", <PatientRecordPage />),
          },
          {
            path: "my-health",
            element: gate("myHealth", <PatientHealthPage />),
          },
          {
            path: "my-appointments",
            element: gate("myAppointments", <PatientAppointmentsPage />),
          },
          {
            path: "family",
            element: gate("family", <FamilyPage />),
          },
          {
            path: "doctor-dashboard",
            element: gate("doctorDashboard", <DoctorDayPage />),
          },
          {
            path: "reminders",
            element: gate("reminders", <RemindersPage />),
          },
          { path: "check-in", element: gate("checkIn", <CheckInPage />) },
          { path: "billing", element: gate("billing", <BillingPage />) },
          { path: "messages", element: gate("messages", <MessageCenterPage />) },
          { path: "insights", element: gate("clinicInsights", <ClinicInsightsPage />) },
          { path: "feedback", element: gate("feedback", <FeedbackPage />) },
          { path: "staff", element: gate("staff", <StaffPage />) },
          { path: "my-bills", element: gate("myBills", <PatientBillsPage />) },
          { path: "my-feedback", element: gate("myFeedback", <PatientFeedbackPage />) },
        ],
      },
    ],
  },
  {
    path: "*",
    element: <NotFoundPage />,
  },
];

export const router = createBrowserRouter([{ element: <Root />, errorElement: <RouteError />, children: routes }]);
