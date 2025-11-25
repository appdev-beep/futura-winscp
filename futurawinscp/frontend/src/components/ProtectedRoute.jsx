import { Navigate } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";

// Normalize role names for consistent checks
const normalizeRole = (role) => {
  if (!role) return role;
  const map = {
    am: "AM",
    "assistant manager": "AM",
    manager: "Manager",
    supervisor: "Supervisor",
    hr: "HR",
    employee: "Employee",
    admin: "Admin",
  };
  return map[role.toLowerCase()] || role;
};

const ProtectedRoute = ({ children, roles }) => {
  const { user, loading } = useContext(AuthContext);

  // Show nothing or a loader while checking auth status
  if (loading) return null; // or <Spinner />

  // Not logged in → redirect to login
  if (!user) return <Navigate to="/login" replace />;

  // Role-based access check
  if (roles) {
    const normalizedUserRole = normalizeRole(user.role);
    const normalizedRoles = roles.map(normalizeRole);
    if (!normalizedRoles.includes(normalizedUserRole)) {
      return (
        <div className="text-center text-red-500 mt-10">
          Access denied. You do not have permission to view this page.
        </div>
      );
    }
  }

  return children;
};

export default ProtectedRoute;
