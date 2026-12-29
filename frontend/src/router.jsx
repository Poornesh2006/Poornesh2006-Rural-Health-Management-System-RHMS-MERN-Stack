import { createBrowserRouter } from "react-router-dom";
import { ProtectedRoute, PublicOnlyRoute, RoleGate } from "./components/auth/RouteGuards";
import { screens } from "./config/navigation";
import { useAuth } from "./context/AuthContext";
import { PatientHomePage } from "./pages/patient/PatientHomePage";
import { PatientSettingsPage } from "./pages/patient/PatientSettingsPage";
import { RemindersPage } from "./pages/reminders/RemindersPage";
import { AppShell } from "./layouts/AppShell";
import { AppointmentsPage } from "./pages/appointments/AppointmentsPage";
import { QueuePage } from "./pages/appointments/QueuePage";
import { WaitingQueuePage } from "./pages/appointments/WaitingQueuePage";
import { AnalyticsPage } from "./pages/analytics/AnalyticsPage";
import { DashboardPage } from "./pages/dashboard/DashboardPage";
import { DoctorDayPage } from "./pages/dashboard/DoctorDayPage";
import { PatientRecordPage } from "./pages/patient/PatientRecordPage";
import { PatientAppointmentsPage } from "./pages/patient/PatientAppointmentsPage";
import { FamilyPage } from "./pages/patient/FamilyPage";
import { PatientHealthPage } from "./pages/patient/PatientHealthPage";
import { LoginPage } from "./pages/auth/LoginPage";
import { DoctorDashboardPage } from "./pages/doctors/DoctorDashboardPage";
import { LaboratoryPage } from "./pages/laboratory/LaboratoryPage";
import { AiGovernancePage } from "./pages/system/AiGovernancePage";
import { AboutProjectPage } from "./pages/system/AboutProjectPage";
import { DevicesPage } from "./pages/system/DevicesPage";
import { HelpCenterPage } from "./pages/system/HelpCenterPage";
import { NotificationsPage } from "./pages/system/NotificationsPage";
import {
  AlertCenterPage,
  CommandCenterPage,
  DocumentVerificationPage,
  FollowUpBoardPage,
  HouseholdsPage,
  PublicVerificationPage,
  ShiftHandoverPage,
} from "./pages/system/OperationsWorkbenchPage";
import { OutreachPage } from "./pages/system/OutreachPage";
import { PlatformPage } from "./pages/system/PlatformPage";
import { ReferralsPage } from "./pages/system/ReferralsPage";
import { SettingsPage } from "./pages/system/SettingsPage";
import { NotFoundPage, AccessDeniedPage, LoadingPage } from "./pages/system/StatusPages";
import { PharmacyPage } from "./pages/pharmacy/PharmacyPage";
import { CalendarPage } from "./pages/appointments/CalendarPage";
import { RegisterPatientPage } from "./pages/patients/RegisterPatientPage";
import { VisitHistoryPage } from "./pages/visits/VisitHistoryPage";
import { PatientListPage } from "./pages/patients/PatientListPage";
import { PatientDetailsPage } from "./pages/patients/PatientDetailsPage";
import { ReportsPage } from "./pages/reports/ReportsPage";
import { VaccinationPage } from "./pages/vaccination/VaccinationPage";

/** "/" — patients get their own home, doctors their day, other staff the clinic dashboard. */
function HomePage() {
  const { isPatient, user } = useAuth();
  if (isPatient) return <PatientHomePage />;
  return user?.role === "doctor" ? <DoctorDayPage /> : <DashboardPage />;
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

export const router = createBrowserRouter([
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
            element: gate("consultation", <DoctorDashboardPage />),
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
        ],
      },
    ],
  },
  {
    path: "*",
    element: <NotFoundPage />,
  },
]);
