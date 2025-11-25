import { useContext } from "react";
import { Navigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";

import EmployeeDashboard from "./dashboards/EmployeeDashboard";
import SupervisorDashboard from "./dashboards/SupervisorDashboard";
import AMDashboard from "./dashboards/AMDashboard";
import ManagerDashboard from "./dashboards/ManagerDashboard";
import HRDashboard from "./dashboards/HRDashboard";
import AdminDashboard from "./dashboards/AdminDashboard";

export default function DashboardRouter() {
  const { user } = useContext(AuthContext);

  if (!user) return <Navigate to="/login" />;

  switch (user.role) {
    case "Employee":
      return <EmployeeDashboard />;

    case "Supervisor":
      return <SupervisorDashboard />;

    case "AM":
    case "Assistant Manager":
      return <AMDashboard />;

    case "Manager":
      return <ManagerDashboard />;

    case "HR":
      return <HRDashboard />;

    case "Admin": // <-- added
      return <AdminDashboard />;

    default:
      return <div>Role dashboard not configured</div>;
  }
}
