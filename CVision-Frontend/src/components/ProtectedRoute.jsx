/**
 * Sends signed-out visitors to the login page, then back to where they were going.
 */
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="route-loading" role="status">
        <span className="spinner" />
        <span className="sr-only">Loading</span>
      </div>
    );
  }

  // Logging out moves to the home page, but this page stays mounted while it fades out.
  // By then the address has changed, so it must not send people to the login page instead.
  if (!isAuthenticated && window.location.pathname !== location.pathname) return null;

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  return children;
}
