










// src/pages/dashboards/SupervisorDashboard.jsx
import { useContext, useState, useEffect } from "react";
import { AuthContext } from "../../context/AuthContext";
import {
  HomeIcon,
  ClipboardDocumentListIcon,
  DocumentTextIcon,
  ArrowRightOnRectangleIcon,
} from "@heroicons/react/24/outline";

export default function SupervisorDashboard() {
  const { user, token, logout } = useContext(AuthContext);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [clList, setClList] = useState([]);
  const [loadingCL, setLoadingCL] = useState(false);
  const [errorCL, setErrorCL] = useState(null);
  const [expandedEmployeeId, setExpandedEmployeeId] = useState(null);
  const [form, setForm] = useState({});
  const [positionCompetencies, setPositionCompetencies] = useState([]);
  const [deletingEmpId, setDeletingEmpId] = useState(null);

  const sidebarItems = [
    { name: "Dashboard", icon: HomeIcon },
    { name: "Competency", icon: ClipboardDocumentListIcon },
    { name: "IDP", icon: DocumentTextIcon },
  ];

  const handleLogout = () => {
    logout();
    window.location.href = "/login";
  };

const fetchEmployees = async () => {
  if (!token) return;
  setLoading(true);
  try {
    const res = await fetch("http://10.10.1.243:3000/api/users", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error("Failed to fetch employees");
    const data = await res.json();
    // Ensure only employees in the same department are included
    const deptEmployees = data
      .filter(
        (emp) =>
          emp.department_id === user?.department_id &&
          emp.role === "Employee"
      )
      .map((emp) => ({
        ...emp,
        position: emp.position_title || "N/A",
        department: emp.department_name || "N/A",
      }));
    setEmployees(deptEmployees);
  } catch (err) {
    setError(err.message);
  } finally {
    setLoading(false);
  }
};



const fetchCLs = async () => {
  if (!token) return;
  setLoadingCL(true);

  try {
    // Prefer server-side filtering when department_id is available
    const url = user?.department_id
      ? `http://10.10.1.243:3000/api/cl?department_id=${user.department_id}`
      : `http://10.10.1.243:3000/api/cl`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) throw new Error("Failed to fetch CLs");

    const data = await res.json();

    // Ensure only CLs from the supervisor's department are stored (defensive client-side check)
    const filtered = (data || []).filter((cl) => {
      // Normalize department id if present
      const clDeptId = cl && (cl.department_id || cl.departmentId || cl.department);
      const userDeptId = user && (user.department_id || user.departmentId || user.department);

      if (clDeptId != null && userDeptId != null) {
        return String(clDeptId) === String(userDeptId);
      }

      // Fallback to department name comparison when ids are missing
      const clDeptName = cl && cl.department_name && typeof cl.department_name === 'string'
        ? cl.department_name.trim().toLowerCase()
        : null;
      const userDeptName = user && user.department_name && typeof user.department_name === 'string'
        ? user.department_name.trim().toLowerCase()
        : null;

      if (clDeptName && userDeptName) {
        return clDeptName === userDeptName;
      }

      // If we cannot determine department, exclude the CL as a safe default
      return false;
    });

    setClList(filtered);
  } catch (err) {
    setErrorCL(err.message);
  } finally {
    setLoadingCL(false);
  }
};


  useEffect(() => {
    fetchEmployees();
    fetchCLs();
  }, [token, user?.department_id]);

  const handleDeleteEmployeeCLs = async (emp) => {
    if (!token) return;
    if (!window.confirm(`Are you sure you want to delete all CLs for ${emp.name}?`)) return;

    setDeletingEmpId(emp.id);

    try {
      // collect all leveling ids to delete, while checking department/supervisor authorization
      const idsToDelete = [];

      for (const submission of emp.cls) {
        const submissionDept = submission.department_id ?? submission.departmentId ?? null;
        const submissionSupervisor = submission.supervisor_id ?? submission.supervisorId ?? null;

        for (const lvl of submission.competencies) {
          const lvlDept = lvl.department_id ?? lvl.departmentId ?? submissionDept;

          if (
            lvlDept != null &&
            String(lvlDept) !== String(user.department_id) &&
            !(submissionSupervisor && submissionSupervisor === user.id)
          ) {
            throw new Error("Unauthorized access: CL doesn't belong to your department.");
          }

          if (!lvl.id && !lvl.leveling_id) continue;
          idsToDelete.push(lvl.id ?? lvl.leveling_id);
        }
      }

      if (idsToDelete.length === 0) {
        alert("No CL records found to delete for this employee.");
        return;
      }

      // perform deletions in parallel
      const results = await Promise.all(
        idsToDelete.map((id) =>
          fetch(`http://10.10.1.243:3000/api/cl/${id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          }).then(async (res) => {
            if (!res.ok) {
              const txt = await res.text().catch(() => null);
              throw new Error(`Failed to delete CL id ${id}: ${res.status} ${txt || res.statusText}`);
            }
            return res;
          })
        )
      );

      // refresh frontend list
      await fetchCLs();
      // remove any local entries for this employee
      setClList((prev) => prev.filter((cl) => {
        const cid = cl.employee_id ?? cl.employee?.id;
        return String(cid) !== String(emp.id);
      }));

      alert(`Deleted ${idsToDelete.length} CL record(s) for ${emp.name}`);
    } catch (err) {
      alert(err.message || 'Failed to delete CL records');
    } finally {
      setDeletingEmpId(null);
    }
  };


const handleEmployeeChange = async (empId) => {
  const emp = employees.find((e) => e.id === empId);
  if (!emp) return;

  setForm({ employeeId: empId, employee: emp });
  setExpandedEmployeeId(empId);

  try {
    const res = await fetch(
      `http://10.10.1.243:3000/api/positions/${emp.position_id}/competencies`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) throw new Error("Failed to fetch position competencies");
    const data = await res.json();

    // Normalize competencies and ensure they belong to the employee's department
    const normalized = data
      .map((pc) => {
        const compId = pc.competency?.id || pc.competency_id || pc.id || null;
        return {
          ...pc,
          competency: {
            id: compId,
            name: pc.competency?.name || pc.name || "Unknown",
            department_id: pc.competency?.department_id || pc.department_id || pc.department?.id || null,
          },
          required_level: pc.required_level ?? pc.mplr ?? 1,
          weight: pc.weight ?? 0,
        };
      })
      .filter((pc) => pc.competency.id !== null);

    // Filter to ensure competencies belong to the employee's department when available
    const filteredCompetencies = normalized.filter((pc) => {
      const compDeptId = pc.competency.department_id ?? pc.department_id ?? null;
      if (compDeptId != null) {
        return String(compDeptId) === String(emp.department_id);
      }
      // If competency department is not provided by the API, include it as a permissive fallback
      return true;
    });

    setPositionCompetencies(filteredCompetencies);

    // Initialize form fields safely
    const initialFields = {};
    filteredCompetencies.forEach((pc) => {
      const compId = pc.competency.id;
      initialFields[`weight_${compId}`] = pc.weight ?? 0;
      initialFields[`currentLevel_${compId}`] = pc.required_level ?? 1;
      initialFields[`justification_${compId}`] = "";
    });
    setForm((prev) => ({ ...prev, ...initialFields }));
  } catch (err) {
    console.error(err);
  }
};


const handleFormChange = (e) => {
  const { name, value, type, files } = e.target;

  setForm((prev) => {
    const updated = { ...prev };

    if (type === "file" && files && files.length > 0) {
      updated[name] = files[0]; // store the File object
    } else if (type !== "file") {
      updated[name] = value;
    }

    // Update final score if relevant
    if (name.startsWith("weight_") || name.startsWith("currentLevel_")) {
      const compId = name.split("_")[1];
      const weight = Number(updated[`weight_${compId}`] ?? 0);
      const level = Number(updated[`currentLevel_${compId}`] ?? 0);
      updated[`final_score_${compId}`] = ((weight / 100) * level).toFixed(2);
    }

    return updated;
  });
};



const computeNormalizedWeights = (entries) => {
  const weights = entries.map((e) => Number(e.weight ?? 0));
  const total = weights.reduce((s, w) => s + w, 0);
  if (total <= 0) {
    // distribute equally
    const share = 100 / Math.max(entries.length, 1);
    return entries.map(() => share);
  }
  return weights.map((w) => (w / total) * 100);
};

const handleFormSubmit = async (e) => {
  e.preventDefault();

  if (!form.employee?.id) {
    console.warn("No employee selected. Submission aborted.");
    return;
  }

  try {
    const formData = new FormData();
    const entriesArr = positionCompetencies.map((pc) => {
      const compId = pc.competency?.id;
      const level = Number(form[`currentLevel_${compId}`] ?? pc.current_level ?? 0);
      const weight = Number(form[`weight_${compId}`] ?? pc.weight ?? 0);
      const justification = form[`justification_${compId}`] ?? "";
      const mplr = pc.required_level ?? pc.mplr ?? 1;
      const file = form[`attachment_${compId}`] ?? null;
      return { compId, level, weight, justification, mplr, file };
    }).filter((x) => x.compId != null);

    // normalize weights so they sum to 100
    const normalizedWeights = computeNormalizedWeights(entriesArr);

    let totalScore = 0;

    formData.append(`entries[0][employeeId]`, form.employee.id);

    for (let i = 0; i < entriesArr.length; i++) {
      const { compId, level, justification, mplr, file } = entriesArr[i];
      const weightNormalized = normalizedWeights[i];

      // final_score mirrors backend formula: (level / mplr) * (weight / 100)
      const final_score = ((level / Math.max(mplr, 1)) * (weightNormalized / 100));
      totalScore += Number(final_score);

      formData.append(`entries[0][competencies][${i}][competencyId]`, compId);
      formData.append(`entries[0][competencies][${i}][level]`, level);
      // send normalized weight (percentage)
      formData.append(`entries[0][competencies][${i}][weight]`, weightNormalized.toFixed(2));
      formData.append(`entries[0][competencies][${i}][final_score]`, final_score.toFixed(4));
      formData.append(`entries[0][competencies][${i}][justification]`, justification);
      if (file) formData.append(`entries[0][competencies][${i}][attachment]`, file);
    }

    // Append total_score INSIDE entries[0]
    formData.append(`entries[0][total_score]`, totalScore.toFixed(4));

    console.log("Submitting CL with normalized weights and computed scores...");

    const res = await fetch("http://10.10.1.243:3000/api/cl/batch", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });

    const data = await res.json();
    console.log("Batch submission response:", data);

    if (!res.ok) throw new Error(data.error || "Failed to submit CL");

    console.info("Competency Levels submitted successfully.");
    setExpandedEmployeeId(null);
    fetchCLs();
  } catch (err) {
    console.error("Failed to submit CL:", err);
    alert(err.message || "Failed to submit CL");
  }
};





  const renderCompetencyTab = () => {
    if (loadingCL) return <p>Loading CLs...</p>;
    if (errorCL) return <p className="text-red-600">{errorCL}</p>;

const clByEmployee = clList.reduce((acc, cl) => {
  const empId = cl.employee_id;

  if (!acc[empId]) {
    acc[empId] = {
      id: empId,
      name: cl.employee_name,
      position: cl.position_title,
      department: cl.department_name,
      cls: []
    };
  }

  acc[empId].cls.push(cl);
  return acc;
}, {});


    return (
      <div className="max-w-5xl mx-auto p-4 space-y-6">
        <div>
          <h2 className="text-3xl font-semibold text-gray-800 mb-4">
            Competency Levelings
          </h2>

          {Object.values(clByEmployee).length ? (
            <ul className="space-y-4">
              {Object.values(clByEmployee).map((emp) => {
const clStatus = emp.cls[0]?.status ?? "Pending";


                return (
                  <li
                    key={emp.id}
                    className="p-4 bg-white rounded shadow border-l-4 border-blue-500"
                  >
                    <div className="flex justify-between items-center mb-2">
                      <div>
                        <p className="font-medium text-lg">{emp.name}</p>
                        <p className="text-sm text-gray-500">
                          Position: {emp.position || emp.userPosition?.title || "N/A"}
                        </p>
                        <p className="text-sm text-gray-700 mt-1">
                          Status:{" "}
                          <span
                            className={`font-semibold ${
                              clStatus === "Pending"
                                ? "text-yellow-600"
                                : clStatus === "Approved"
                                ? "text-green-600"
                                : "text-red-600"
                            }`}
                          >
                            {clStatus}
                          </span>
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          handleDeleteEmployeeCLs(emp)
                        }
                        className="text-red-600 hover:underline"
                      >
                        Delete All CLs
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p>No competency levelings found for your department.</p>
          )}
        </div>

        <div>
          <h2 className="text-3xl font-semibold text-gray-800 mb-4">
            Employees in Your Department
          </h2>

          {employees.length ? (
            <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {employees.map((emp) => (
                <li
                  key={emp.id}
                  className="p-4 bg-white rounded shadow cursor-pointer border-l-4 border-blue-500 hover:shadow-lg hover:bg-blue-50 transition-all"
                  onClick={() =>
                    handleEmployeeChange(emp.id)
                  }
                >
                  <p className="font-medium text-lg">{emp.name}</p>
                  <p className="text-sm text-gray-500">
                    {emp.position || "No position"}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p>No employees in your department.</p>
          )}
        </div>

        {expandedEmployeeId && (
          <CLFormModal
            positionCompetencies={positionCompetencies}
            form={form}
            handleFormChange={handleFormChange}
            handleFormSubmit={handleFormSubmit}
            closeModal={() =>
              setExpandedEmployeeId(null)
            }
          />
        )}
      </div>
    );
  };

  const renderContent = () => {
    if (loading) return <p>Loading...</p>;
    if (error)
      return <p className="text-red-600">{error}</p>;

    switch (activeTab) {
      case "Dashboard":
        return <DashboardTab employees={employees} />;
      case "Competency":
        return renderCompetencyTab();
      case "IDP":
        return <IDPTab employees={employees} />;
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
      </main>
    </div>
  );
}

const CLFormModal = ({
  positionCompetencies,
  form,
  handleFormChange,  // <-- use parent function
  handleFormSubmit,
  closeModal,
}) => {
  const emp = form.employee || {};

  const levels = [
    { level: 1, name: "Fundamental Awareness", definition: "Limited or basic understanding of concepts; awareness of the subject matter but lacks practical experience." },
    { level: 2, name: "Novice", definition: "Basic understanding and limited experience; able to perform tasks with guidance and supervision." },
    { level: 3, name: "Intermediate", definition: "Competent in the subject matter with moderate experience; can work independently with occasional guidance." },
    { level: 4, name: "Advanced", definition: "Highly skilled with extensive experience; capable of handling complex tasks independently and providing guidance to others." },
    { level: 5, name: "Expert", definition: "Highest level of proficiency; possesses exceptional skills, knowledge, and experience; considered a subject matter expert and may provide strategic leadership in the field." },
  ];

  const totalScore = positionCompetencies
    .reduce((sum, pc) => sum + Number(form[`final_score_${pc.competency.id}`] ?? 0), 0)
    .toFixed(2);

  const getCompetencyLevel = (score) => {
    const n = Number(score);
    if (n < 1.5) return "Fundamental Awareness";
    if (n < 2.5) return "Novice";
    if (n < 3.5) return "Intermediate";
    if (n < 4.5) return "Advanced";
    return "Expert";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
      <div className="relative max-w-6xl w-full p-6 bg-white rounded-lg shadow-lg overflow-y-auto max-h-[90vh] pointer-events-auto">
        <button className="absolute top-3 right-3 text-red-600 font-bold text-lg hover:text-red-800" onClick={closeModal}>X</button>

        <h3 className="text-2xl font-semibold mb-4 text-gray-800">Employee Competencies</h3>

        <div className="mb-6 grid grid-cols-2 gap-x-6 gap-y-2 text-gray-700">
          <p><span className="font-semibold">Employee Name:</span> {emp.name || "N/A"}</p>
          <p><span className="font-semibold">Position:</span> {emp.position || "N/A"}</p>
          <p><span className="font-semibold">Department/Campaign:</span> {emp.department || "N/A"}</p>
          <p><span className="font-semibold">Date Hired:</span> {emp.date_hired || "N/A"}</p>
          <p><span className="font-semibold">Employee Status:</span> {emp.status || "N/A"}</p>
        </div>

        <div className="mb-6 overflow-x-auto">
          <h4 className="font-semibold mb-2 text-gray-800">Level Proficiency Definitions</h4>
          <table className="w-full text-sm border border-gray-300">
            <thead className="bg-gray-100">
              <tr>
                <th className="border px-2 py-1">Level</th>
                <th className="border px-2 py-1">Proficiency</th>
                <th className="border px-2 py-1">Definition</th>
              </tr>
            </thead>
            <tbody>
              {levels.map(lvl => (
                <tr key={lvl.level}>
                  <td className="border px-2 py-1 text-center">{lvl.level}</td>
                  <td className="border px-2 py-1">{lvl.name}</td>
                  <td className="border px-2 py-1">{lvl.definition}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

<div className="overflow-x-auto">
  <h4 className="font-semibold mb-2 text-gray-800">Competency Assessment</h4>
  {positionCompetencies.length ? (
    <form onSubmit={handleFormSubmit}>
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
          {positionCompetencies.map(pc => {
            const compId = pc.competency.id;
            return (
              <tr key={compId}>
                <td className="border px-2 py-1">{pc.competency.name}</td>
                <td className="border px-2 py-1">
                  <input
                    type="number"
                    name={`weight_${compId}`}
                    value={form[`weight_${compId}`] ?? pc.weight ?? 0}
                    onChange={handleFormChange}
                    className="w-full bg-white px-1 py-0.5 rounded-sm focus:outline-none focus:ring-2 focus:ring-blue-400 text-sm"
                  />
                </td>
                <td className="border px-2 py-1 text-center">{pc.required_level ?? 0}</td>
                <td className="border px-2 py-1">
                  <input
                    type="number"
                    name={`currentLevel_${compId}`}
                    value={form[`currentLevel_${compId}`] ?? pc.current_level ?? 0}
                    onChange={handleFormChange}
                    className="w-full bg-white px-1 py-0.5 rounded-sm focus:outline-none focus:ring-2 focus:ring-blue-400 text-sm"
                  />
                </td>
                <td className="border px-2 py-1 text-center">{form[`final_score_${compId}`] ?? 0}</td>
                <td className="border px-2 py-1 flex flex-col gap-1">
                  <textarea
                    name={`justification_${compId}`}
                    value={form[`justification_${compId}`] ?? ""}
                    onChange={handleFormChange}
                    className="w-full bg-white px-1 py-0.5 rounded-sm focus:outline-none focus:ring-2 focus:ring-blue-400 text-sm"
                    placeholder="Add comments"
                  />
                  <input
                    type="file"
                    name={`attachment_${compId}`}
                    onChange={handleFormChange}
                    accept=".pdf,image/*"
                    className="text-sm"
                  />
                  {form[`attachment_${compId}`] && (
                    <span className="text-xs text-gray-600">
                      Selected: {form[`attachment_${compId}`].name}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="mt-4 text-right text-lg font-semibold text-gray-800">
        Total Score: {totalScore} - {getCompetencyLevel(totalScore)}
      </div>

      <button
        type="submit"
        className="mt-4 bg-blue-500 text-white px-5 py-2 rounded-sm font-medium hover:bg-blue-600 transition-colors text-base"
      >
        Submit
      </button>
    </form>
  ) : (
    <p className="text-gray-500 text-base">Select an employee to load their position competencies.</p>
  )}
</div>

      </div>
    </div>
  );
};





const Sidebar = ({
  sidebarItems,
  activeTab,
  setActiveTab,
  user,
  handleLogout,
}) => (
  <aside className="w-64 bg-gray-100 p-4 border-r border-gray-200">
    <div className="mb-6">
      <h1 className="text-xl font-bold text-gray-800">
        Supervisor
      </h1>
      <p className="text-sm text-gray-600">{user?.name}</p>
    </div>
    <nav className="space-y-2">
      {sidebarItems.map((item) => (
        <button
          key={item.name}
          onClick={() => setActiveTab(item.name)}
          className={`flex items-center gap-2 w-full px-3 py-2 rounded text-left text-gray-700 hover:bg-gray-200 ${
            activeTab === item.name
              ? "bg-gray-200 font-semibold"
              : ""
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

const DashboardTab = ({ employees }) => (
  <div>
    <h2 className="text-2xl font-semibold text-gray-800 mb-4">
      Dashboard
    </h2>
    <p className="text-gray-600 mb-4">
      Overview of your team.
    </p>
    {employees.length ? (
      <ul className="space-y-2">
        {employees.map((e) => (
          <li
            key={e.id}
            className="p-3 bg-white rounded shadow"
          >
            <p className="font-medium">{e.name}</p>
            <p className="text-sm text-gray-500">
              {e.position || "No position"}
            </p>
          </li>
        ))}
      </ul>
    ) : (
      <p>No employees in your department.</p>
    )}
  </div>
);

const IDPTab = ({ employees }) => (
  <div>
    <h2 className="text-2xl font-semibold text-gray-800 mb-4">
      IDP
    </h2>
    {employees.length ? (
      <ul className="space-y-2">
        {employees.map((e) => (
          <li
            key={e.id}
            className="p-3 bg-white rounded shadow"
          >
            <p className="font-medium">{e.name}</p>
            <p className="text-sm text-gray-500">
              Development plan status:{" "}
              {e.idp_status || "Not started"}
            </p>
          </li>
        ))}
      </ul>
    ) : (
      <p>No employee IDPs in your department.</p>
    )}
  </div>
);