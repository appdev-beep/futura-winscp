// src/pages/dashboards/AssistantManagerDashboard.jsx
import { useEffect, useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import {
  HomeIcon,
  ClipboardDocumentListIcon,
  DocumentTextIcon,
  ArrowRightOnRectangleIcon,
} from "@heroicons/react/24/outline";
import { AuthContext } from "../../context/AuthContext";

export default function AssistantManagerDashboard() {
  const baseUrl = "http://10.10.1.243:3000/api";
  const { user, token, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("Dashboard");
  const [clList, setClList] = useState([]);
  const [idpList, setIdpList] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [returnModal, setReturnModal] = useState({ visible: false, employeeId: null, remarks: "" });

  const sidebarItems = [
    { name: "Dashboard", icon: HomeIcon },
    { name: "Competency", icon: ClipboardDocumentListIcon },
    { name: "IDP", icon: DocumentTextIcon },
  ];

  useEffect(() => {
    const allowedRoles = ["AM", "Assistant Manager"];
    if (!token || !user || !allowedRoles.includes(user.role)) {
      alert("Unauthorized access. Please log in as Assistant Manager.");
      navigate("/login", { replace: true });
      return;
    }
    loadCLs();
    loadIDPs();
  }, [token, user]);

  async function apiRequest(endpoint, method = "GET", body = null) {
    setMessage("Loading...");
    setError(false);
    try {
      const res = await fetch(baseUrl + endpoint, {
        method,
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : null,
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || "Request failed.");
        setError(true);
        return null;
      }
      setMessage("");
      console.log(`Data from ${endpoint}:`, data);
      return data;
    } catch (err) {
      setMessage("Network error: " + err.message);
      setError(true);
      return null;
    }
  }

  const loadCLs = async () => {
    const data = await apiRequest("/cl");
    if (data) setClList(data);
  };

  const loadIDPs = async () => {
    const data = await apiRequest("/idp");
    if (data) setIdpList(data);
  };

  const approveCL = async (id) => {
    await apiRequest(`/cl/${id}/approve/am`, "POST");
    loadCLs();
  };

  const returnCL = async (id, remarks) => {
    if (!remarks) return;
    await apiRequest(`/cl/${id}/return/am`, "POST", { remarks });
    loadCLs();
  };

  const approveIDP = async (id) => {
    await apiRequest(`/idp/${id}/approve/am`, "POST");
    loadIDPs();
  };

  const returnIDP = async (id) => {
    const remarks = prompt("Enter remarks for returning this IDP:");
    if (!remarks) return;
    await apiRequest(`/idp/${id}/return/am`, "POST", { remarks });
    loadIDPs();
  };

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const handleReturn = async () => {
    if (!returnModal.remarks) return;
    await returnCL(returnModal.employeeId, returnModal.remarks);
    setReturnModal({ visible: false, employeeId: null, remarks: "" });
  };

const renderCLTab = () => {
  // Group CLs by employee
  const groupedCLs = clList.reduce((acc, cl) => {
    if (!acc[cl.employee_id]) {
      acc[cl.employee_id] = {
        employee: cl.employee,
        competencies: [],
      };
    }
    acc[cl.employee_id].competencies.push(cl);
    return acc;
  }, {});

  const employees = Object.values(groupedCLs);

  return (
    <div className="max-w-6xl mx-auto p-4 space-y-6">
      {employees.length === 0 ? (
        <p className="text-center text-gray-600">No pending CLs</p>
      ) : (
        employees.map((emp) => {
          return (
            <div key={emp.employee.id} className="bg-white p-4 rounded shadow space-y-4">
              {/* Employee Info */}
              <div className="space-y-1">
                <h3 className="text-xl font-semibold text-gray-800">{emp.employee.name}</h3>
                <p><strong>Position:</strong> {emp.employee.userPosition?.title || "N/A"}</p>
                <p><strong>Department/Campaign:</strong> {emp.employee.userDepartment?.name || "N/A"}</p>
                <p><strong>Date Hired:</strong> {emp.employee.dateHired || "N/A"}</p>
                <p><strong>Employee Status:</strong> {emp.employee.status || "N/A"}</p>
              </div>

              {/* Level Proficiency Table */}
              <div className="overflow-x-auto">
                <h4 className="text-lg font-semibold text-gray-700 mb-2">Level Proficiency Definitions</h4>
                <table className="w-full border-collapse border">
                  <thead className="bg-gray-200">
                    <tr>
                      <th className="border p-2">Level</th>
                      <th className="border p-2">Proficiency</th>
                      <th className="border p-2">Definition</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[1, 2, 3, 4, 5].map((l) => {
                      const names = ["Fundamental Awareness", "Novice", "Intermediate", "Advanced", "Expert"];
                      const defs = [
                        "Limited or basic understanding; awareness but no practical experience.",
                        "Basic understanding; can perform tasks with guidance.",
                        "Competent; can work independently with occasional guidance.",
                        "Highly skilled; handles complex tasks independently.",
                        "Exceptional skills; subject matter expert."
                      ];
                      return (
                        <tr key={l}>
                          <td className="border p-2 text-center">{l}</td>
                          <td className="border p-2">{names[l - 1]}</td>
                          <td className="border p-2">{defs[l - 1]}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Competency Assessment Table */}
              <div className="overflow-x-auto">
                <h4 className="font-semibold mb-2 text-gray-800">Competency Assessment</h4>
                {emp.competencies?.length ? (
                  <table className="w-full text-sm border border-gray-300">
                    <thead className="bg-gray-100">
                      <tr>
                        <th className="border px-2 py-1">Competency</th>
                        <th className="border px-2 py-1">Weight (%)</th>
                        <th className="border px-2 py-1">MPLR</th>
                        <th className="border px-2 py-1">Level (1-5)</th>
                        <th className="border px-2 py-1">Final Score</th>
                        <th className="border px-2 py-1">Comments</th>
                      </tr>
                    </thead>
                    <tbody>
                      {emp.competencies.map((c) => (
                        <tr key={c.id}>
                          <td className="border px-2 py-1">{c.competency?.name || "N/A"}</td>
                          <td className="border px-2 py-1 text-center">{c.weight ?? c.competency?.weight ?? 0}</td>
                          <td className="border px-2 py-1 text-center">{c.mplr ?? c.required_level ?? 1}</td>
                          <td className="border px-2 py-1 text-center">{c.level ?? 1}</td>
                          <td className="border px-2 py-1 text-center">{Number(c.final_score ?? 0).toFixed(2)}</td>
                          <td className="border px-2 py-1">{c.comments ?? c.justification ?? ""}</td>
                        </tr>
                      ))}

                      {/* Total Score Row */}
                      <tr className="bg-gray-100 font-semibold">
                        <td className="border px-2 py-1 text-right" colSpan={4}>Total Score:</td>
                        <td className="border px-2 py-1 text-center">
                          {emp.competencies.reduce(
                            (sum, c) => sum + Number(c.final_score ?? 0),
                            0
                          ).toFixed(2)}
                        </td>
                        <td className="border px-2 py-1"></td>
                      </tr>
                    </tbody>
                  </table>
                ) : (
                  <p className="text-gray-500 text-base">No competencies submitted by supervisor.</p>
                )}
              </div>

              {/* Actions */}
              <div className="flex space-x-2 mt-2">
                <button
                  onClick={() => approveCL(emp.competencies[0].employee_id)}
                  className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
                >
                  Approve
                </button>
                <button
                  onClick={() => setReturnModal({ visible: true, employeeId: emp.competencies[0].employee_id, remarks: "" })}
                  className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700"
                >
                  Return
                </button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};




  const renderIDPTab = () => (
    <div className="max-w-6xl mx-auto p-4 space-y-6">
      <div className="bg-white p-4 rounded shadow">
        <h2 className="text-3xl font-semibold text-gray-800 mb-4">Pending Individual Development Plans (IDP)</h2>
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-gray-200 text-left">
              <th className="border p-2">Employee</th>
              <th className="border p-2">Position</th>
              <th className="border p-2">Department</th>
              <th className="border p-2">Development Plan</th>
              <th className="border p-2">Status</th>
              <th className="border p-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {idpList.length === 0 ? (
              <tr>
                <td className="border p-2 text-center" colSpan="6">No pending IDPs</td>
              </tr>
            ) : (
              idpList.map((idp) => (
                <tr key={idp.id}>
                  <td className="border p-2">{idp.employee?.name || "N/A"}</td>
                  <td className="border p-2">{idp.employee?.userPosition?.title || "N/A"}</td>
                  <td className="border p-2">{idp.employee?.userDepartment?.name || "N/A"}</td>
                  <td className="border p-2">{idp.plan || "N/A"}</td>
                  <td className="border p-2">{idp.status}</td>
                  <td className="border p-2 space-x-2">
                    <button onClick={() => approveIDP(idp.id)} className="bg-green-600 text-white px-2 py-1 rounded hover:bg-green-700">Approve</button>
                    <button onClick={() => returnIDP(idp.id)} className="bg-red-600 text-white px-2 py-1 rounded hover:bg-red-700">Return</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderContent = () => {
    switch (activeTab) {
      case "Dashboard":
        return <DashboardTab user={user} clList={clList} idpList={idpList} />;
      case "Competency":
        return renderCLTab();
      case "IDP":
        return renderIDPTab();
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
          <div className={`mt-2 text-sm ${error ? "text-red-700" : "text-green-700"}`}>
            {message}
          </div>
        )}
      </main>
    </div>
  );
}

const Sidebar = ({ sidebarItems, activeTab, setActiveTab, user, handleLogout }) => (
  <aside className="w-64 bg-gray-100 p-4 border-r border-gray-200">
    <div className="mb-6">
      <h1 className="text-xl font-bold text-gray-800">Assistant Manager</h1>
      <p className="text-sm text-gray-600">{user?.name}</p>
    </div>
    <nav className="space-y-2">
      {sidebarItems.map((item) => (
        <button
          key={item.name}
          onClick={() => setActiveTab(item.name)}
          className={`flex items-center gap-2 w-full px-3 py-2 rounded text-left text-gray-700 hover:bg-gray-200 ${activeTab === item.name ? "bg-gray-200 font-semibold" : ""}`}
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

const DashboardTab = ({ user, clList, idpList }) => (
  <div>
    <h2 className="text-3xl font-semibold text-gray-800 mb-4">Dashboard</h2>
    <p className="text-gray-600 mb-2">Welcome, {user?.name}</p>
    <p className="text-gray-600 mb-2">
      Pending CLs: {clList.length} | Pending IDPs: {idpList.length}
    </p>
  </div>
);
 