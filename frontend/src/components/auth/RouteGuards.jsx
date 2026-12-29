import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { canAccess } from "../../config/navigation";
import { ChangePasswordPage } from "../../pages/auth/ChangePasswordPage";

/** Requires a signed-in user (optionally with one of `allowedRoles`). */
export function ProtectedRoute({ allowedRoles }) {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) {
    return <Navigate replace to="/login" />;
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

  if (isAuthenticated) {
    return <Navigate replace to="/" />;
  }

  return children;
}
