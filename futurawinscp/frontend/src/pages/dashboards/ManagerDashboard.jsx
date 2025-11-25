import { useEffect, useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import API from "../../api/api";
import {
  HomeIcon,
  ClipboardDocumentListIcon,
  DocumentTextIcon,
  ArrowRightOnRectangleIcon,
} from "@heroicons/react/24/outline";
import { AuthContext } from "../../context/AuthContext";

export default function ManagerDashboard() {
  const { user, token, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("Dashboard");
  const [clList, setClList] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [expanded, setExpanded] = useState(null);

  const sidebarItems = [
    { name: "Dashboard", icon: HomeIcon },
    { name: "Competency", icon: ClipboardDocumentListIcon },
    { name: "IDP", icon: DocumentTextIcon },
  ];

  useEffect(() => {
    const allowedRoles = ["Manager"];
    if (!token || !user || !allowedRoles.includes(user.role)) {
      alert("Unauthorized access. Please log in as Manager.");
      navigate("/login", { replace: true });
      return;
    }
    loadCLs();
  }, [token, user]);

  async function apiRequest(endpoint, method = "GET", body = null) {
    setMessage("Loading...");
    setError(false);
    try {
      const res = await API({ url: endpoint, method, data: body });
      setMessage("");
      return res.data;
    } catch (err) {
      const msg = err?.response?.data?.error || err.message || "Request failed";
      setMessage(msg);
      setError(true);
      return null;
    }
  }

  const loadCLs = async () => {
    const data = await apiRequest("/cl");
    console.log("Manager - /cl raw result:", data);

    if (!data || !Array.isArray(data)) {
      setClList([]);
      return;
    }

    const userDeptId = user?.department_id ?? null;

    const filtered = data.filter((cl) => {
      if (!cl) return false;
      if (cl.status !== "Manager_Review") return false;

      const clDeptId = cl.department_id ?? cl.departmentId ?? cl.department ?? null;
      if (clDeptId != null && userDeptId != null) return String(clDeptId) === String(userDeptId);

      const clDeptName = cl.department_name && typeof cl.department_name === "string" ? cl.department_name.trim().toLowerCase() : null;
      const userDeptName = user?.department_name && typeof user.department_name === "string" ? user.department_name.trim().toLowerCase() : null;
      if (clDeptName && userDeptName) return clDeptName === userDeptName;

      return false;
    });

    console.log("Manager - filtered CL count:", filtered.length);
    setClList(filtered);
  };

  const approveCL = async (submissionId) => {
    setMessage("Approving...");
    setError(false);
    try {
      const res = await API.post(`/cl/${submissionId}/approve/manager`);
      setMessage(res.data?.message || "Approved");
    } catch (err) {
      const msg = err?.response?.data?.error || err.message || "Approve failed";
      setMessage(msg);
      setError(true);
    }
    await loadCLs();
  };

  const returnCL = async (submissionId) => {
    const remarks = prompt("Enter remarks for returning this CL:");
    if (!remarks) return;
    setMessage("Returning...");
    setError(false);
    try {
      const res = await API.post(`/cl/${submissionId}/return/manager`, { remarks });
      setMessage(res.data?.message || "Returned");
    } catch (err) {
      const msg = err?.response?.data?.error || err.message || "Return failed";
      setMessage(msg);
      setError(true);
    }
    await loadCLs();
  };

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const grouped = clList.reduce((acc, cl) => {
    const sid = cl.submissionId;
    if (!acc[sid]) {
      acc[sid] = {
        submissionId: sid,
        employee_name: cl.employee_name,
        position_title: cl.position_title,
        department_name: cl.department_name,
        status: cl.status,
        competencies: [],
      };
    }
    acc[sid].competencies.push(...cl.competencies);
    return acc;
  }, {});

  const renderCLTab = () => (
    <div className="max-w-6xl mx-auto p-4 space-y-6">
      {Object.values(grouped).length === 0 ? (
        <p className="text-center text-gray-600">
          No pending CLs for Manager review
        </p>
      ) : (
        Object.values(grouped).map((sub) => (
          <div key={sub.submissionId} className="bg-white p-5 rounded shadow">
            <h2 className="text-2xl font-semibold mb-2">
              {sub.employee_name}
            </h2>

            <p className="text-gray-700">
              <strong>Position:</strong> {sub.position_title}
            </p>
            <p className="text-gray-700">
              <strong>Department:</strong> {sub.department_name}
            </p>

            <p className="mt-2 text-gray-800">
              <strong>Status:</strong>{" "}
              <span className="text-blue-600 font-semibold">
                {sub.status}
              </span>
            </p>

            <button
              className="mt-4 text-blue-600 underline"
              onClick={() =>
                setExpanded(expanded === sub.submissionId ? null : sub.submissionId)
              }
            >
              {expanded === sub.submissionId
                ? "Hide Assessment"
                : "View Assessment"}
            </button>

            {expanded === sub.submissionId && (
              <div className="overflow-x-auto mt-6 border rounded-lg p-4 bg-gray-50">
                <h4 className="font-semibold mb-2 text-gray-800">
                  Competency Assessment
                </h4>

                <table className="w-full text-sm border border-gray-300">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="border px-2 py-1">Competency</th>
                      <th className="border px-2 py-1">Weight (%)</th>
                      <th className="border px-2 py-1">MPLR</th>
                      <th className="border px-2 py-1">Level</th>
                      <th className="border px-2 py-1">Final Score</th>
                      <th className="border px-2 py-1">Comments</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sub.competencies.map((c, idx) => (
                      <tr key={idx}>
                        <td className="border px-2 py-1">{c.competency}</td>
                        <td className="border px-2 py-1 text-center">
                          {c.weight}
                        </td>
                        <td className="border px-2 py-1 text-center">
                          {c.mplr}
                        </td>
                        <td className="border px-2 py-1 text-center">
                          {c.level}
                        </td>
                        <td className="border px-2 py-1 text-center">
                          {Number(c.final_score).toFixed(2)}
                        </td>
                        <td className="border px-2 py-1">
                          {c.justification || c.comments || ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex gap-4 mt-4">
              <button
                onClick={() => approveCL(sub.submissionId)}
                className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
              >
                Approve
              </button>

              <button
                onClick={() => returnCL(sub.submissionId)}
                className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700"
              >
                Return
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );

  const renderContent = () => {
    switch (activeTab) {
      case "Dashboard":
        return (
          <div>
            <h2 className="text-3xl font-semibold mb-4">Dashboard</h2>
            <p>Welcome, {user.name}</p>
            <p>Pending CLs: {Object.keys(grouped).length}</p>
          </div>
        );
      case "Competency":
        return renderCLTab();
      default:
        return null;
    }
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar
        sidebarItems={sidebarItems}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        handleLogout={handleLogout}
      />
      <main className="flex-1 bg-gray-50 p-6">
        {renderContent()}
        {message && (
          <div
            className={`mt-2 text-sm ${error ? "text-red-700" : "text-green-700"}`}
          >
            {message}
          </div>
        )}
      </main>
    </div>
  );
}

const Sidebar = ({
  sidebarItems,
  activeTab,
  setActiveTab,
  user,
  handleLogout,
}) => (
  <aside className="w-64 bg-gray-100 p-4 border-r border-gray-200">
    <div className="mb-6">
      <h1 className="text-xl font-bold text-gray-800">Manager</h1>
      <p className="text-sm text-gray-600">{user?.name}</p>
    </div>

    <nav className="space-y-2">
      {sidebarItems.map((item) => (
        <button
          key={item.name}
          onClick={() => setActiveTab(item.name)}
          className={`flex items-center gap-2 w-full px-3 py-2 rounded text-left text-gray-700 hover:bg-gray-200 ${
            activeTab === item.name ? "bg-gray-200 font-semibold" : ""
          }`}
        >
          <item.icon className="w-5 h-5" />
          {item.name}
        </button>
      ))}

      <button
        onClick={handleLogout}
        className="flex items-center gap-2 w-full px-3 py-2 mt-4 rounded text-left text-red-600 hover:bg-red-100"
      >
        <ArrowRightOnRectangleIcon className="w-5 h-5" />
        Logout
      </button>
    </nav>
  </aside>
);
