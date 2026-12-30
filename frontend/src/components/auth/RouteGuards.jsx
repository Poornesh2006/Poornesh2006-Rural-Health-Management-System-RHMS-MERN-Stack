import { lazy } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { canAccess } from "../../config/navigation";
import { ChangePasswordPage } from "../../pages/auth/ChangePasswordPage";

const LandingPage = lazy(() => import("../../pages/public/LandingPage").then((module) => ({ default: module.LandingPage })));

/** Where the visitor was heading, so a link in a message still works after signing in. */
function useIntendedPath() {
  const { state } = useLocation();
  return typeof state?.from === "string" && state.from.startsWith("/") ? state.from : "/";
}

/** Requires a signed-in user (optionally with one of `allowedRoles`). */
export function ProtectedRoute({ allowedRoles }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    // "/" is the clinic's public page for visitors and the dashboard for signed-in people.
    if (location.pathname === "/") return <LandingPage />;
    return <Navigate replace state={{ from: `${location.pathname}${location.search}` }} to="/login" />;
  }

  // Temporary password (new patient login, or reset by staff): must change it first.
  if (user?.mustChangePassword) {
    return <ChangePasswordPage />;
  }

  if (allowedRoles?.length && !allowedRoles.includes(user?.role)) {
    return <Navigate replace to="/access-denied" />;
  }

  return <Outlet />;
}

/**
 * Wraps a single page: only roles listed for `screen` in config/navigation.js
 * may open it; anyone else sees the Access denied page.
 */
export function RoleGate({ screen, children }) {
  const { user } = useAuth();

  if (screen && !canAccess(screen, user?.role)) {
    return <Navigate replace to="/access-denied" />;
  }

  return children;
}

export function PublicOnlyRoute({ children }) {
  const { isAuthenticated } = useAuth();
  const intended = useIntendedPath();

  if (isAuthenticated) {
    return <Navigate replace to={intended} />;
  }

  return children;
}
