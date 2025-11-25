import { useEffect, useState } from "react";

export default function AdminDashboard() {
const API_USERS = "http://10.10.1.243:3000/api/users";
const API_DEPARTMENTS = "http://10.10.1.243:3000/api/department";
const API_POSITIONS = "http://10.10.1.243:3000/api/positions";


  const token = localStorage.getItem("token");
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const [departmentsMap, setDepartmentsMap] = useState({});
  const [positionsMap, setPositionsMap] = useState({});
  const [users, setUsers] = useState([]);

  const [formData, setFormData] = useState({
    employee_id: "",
    name: "",
    email: "",
    password: "",
    role: "",
    department_id: "",
    position_id: "",
  });

  useEffect(() => {
    if (!token || user.role !== "Admin") {
      alert("Unauthorized. Please log in as Admin.");
      window.location.href = "login.html";
      return;
    }

    genEmployeeId();
    loadDepartments();
    loadPositions();
    loadUsers();
  }, []);

  function genEmployeeId() {
    setFormData((prev) => ({ ...prev, employee_id: `EMP${Date.now().toString().slice(-6)}` }));
  }

  async function loadDepartments() {
    try {
      const res = await fetch(API_DEPARTMENTS, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      const map = {};
      data.forEach((d) => (map[d.id] = d.name));
      setDepartmentsMap(map);
    } catch (err) {
      console.error(err);
      alert("Error loading departments.");
    }
  }

  async function loadPositions() {
    try {
      const res = await fetch(API_POSITIONS, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      const map = {};
      data.forEach((p) => (map[p.id] = p.title));
      setPositionsMap(map);
    } catch (err) {
      console.error("Error loading positions", err);
    }
  }

  async function loadPositionsByDepartment(deptId) {
    if (!deptId) return;
    try {
      const res = await fetch(`${API_POSITIONS}/by-department/${deptId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return await res.json();
    } catch (err) {
      console.error("Error loading filtered positions", err);
    }
  }

  async function loadUsers() {
    try {
      const res = await fetch(API_USERS, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setUsers(data);
    } catch (err) {
      console.error(err);
      alert("Failed to load users.");
    }
  }

  async function deleteUser(id) {
    if (!confirm("Delete this user?")) return;
    try {
      const res = await fetch(`${API_USERS}/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        alert((data && data.error) || `Failed deleting user: ${res.statusText}`);
        return;
      }
      alert((data && data.message) || "User deleted");
      loadUsers();
    } catch (err) {
      console.error(err);
      alert("Failed deleting user.");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();

    try {
      const res = await fetch(`${API_USERS}/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        const text = await res.text();
        alert(`Create failed: ${text}`);
        return;
      }

      alert("User Created Successfully");
      setFormData({
        employee_id: "",
        name: "",
        email: "",
        password: "",
        role: "",
        department_id: "",
        position_id: "",
      });
      genEmployeeId();
      loadUsers();
    } catch (err) {
      console.error(err);
      alert("Failed to create user.");
    }
  }

  function handleChange(e) {
    setFormData((prev) => ({ ...prev, [e.target.id]: e.target.value }));
  }

  async function handleDepartmentChange(e) {
    const deptId = e.target.value;
    setFormData((prev) => ({ ...prev, department_id: deptId, position_id: "" }));
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "login.html";
  }

  return (
    <div className="p-6 bg-gray-100 min-h-screen">
      <nav className="bg-blue-600 text-white rounded-lg p-4 flex justify-between items-center mb-6">
        <h1 className="font-bold text-xl">FUTURA Admin</h1>
        <div className="flex items-center gap-4">
          <span>{user.name} ({user.role})</span>
          <button onClick={logout} className="bg-white text-black px-3 py-1 rounded">Logout</button>
        </div>
      </nav>

      <div className="bg-white rounded-lg shadow p-5 mb-6">
        <h2 className="text-lg font-semibold mb-4">Create New User</h2>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input id="employee_id" value={formData.employee_id} readOnly className="border p-2 rounded" placeholder="Employee ID" />
          <input id="name" value={formData.name} onChange={handleChange} className="border p-2 rounded" placeholder="Name" required />
          <input id="email" value={formData.email} onChange={handleChange} className="border p-2 rounded" placeholder="Email" required />
          <input id="password" type="password" value={formData.password} onChange={handleChange} className="border p-2 rounded" placeholder="Password" required />

          <select id="role" value={formData.role} onChange={handleChange} className="border p-2 rounded" required>
            <option value="">Select Role</option>
            <option>Employee</option>
            <option>Supervisor</option>
            <option>Assistant Manager</option>
            <option>Manager</option>
            <option>HR</option>
            <option>Admin</option>
          </select>

          <select id="department_id" value={formData.department_id} onChange={handleDepartmentChange} className="border p-2 rounded" required>
            <option value="">Select Department</option>
            {Object.entries(departmentsMap).map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>

          <select id="position_id" value={formData.position_id} onChange={handleChange} className="border p-2 rounded" required>
            <option value="">Select Position</option>
            {Object.entries(positionsMap).map(([id, title]) => (
              <option key={id} value={id}>{title}</option>
            ))}
          </select>

          <button type="submit" className="col-span-2 bg-green-600 text-white px-4 py-2 rounded">Create User</button>
        </form>
      </div>

      <div className="bg-white rounded-lg shadow p-5">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-lg font-semibold">Users List</h2>
          <button onClick={loadUsers} className="bg-gray-300 px-3 py-1 rounded">Refresh</button>
        </div>

        <div className="overflow-y-auto max-h-[400px]">
          <table className="w-full border">
            <thead className="bg-gray-800 text-white">
              <tr>
                <th className="p-2 border">ID</th>
                <th className="p-2 border">Employee ID</th>
                <th className="p-2 border">Name</th>
                <th className="p-2 border">Email</th>
                <th className="p-2 border">Role</th>
                <th className="p-2 border">Department</th>
                <th className="p-2 border">Position</th>
                <th className="p-2 border">Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border hover:bg-gray-100">
                  <td className="p-2 border">{u.id}</td>
                  <td className="p-2 border">{u.employee_id}</td>
                  <td className="p-2 border">{u.name}</td>
                  <td className="p-2 border">{u.email}</td>
                  <td className="p-2 border">{u.role}</td>
                  <td className="p-2 border">{departmentsMap[u.department_id] || "N/A"}</td>
                  <td className="p-2 border">{positionsMap[u.position_id] || "N/A"}</td>
                  <td className="p-2 border">
                    <button onClick={() => deleteUser(u.id)} className="bg-red-600 text-white px-2 py-1 rounded text-sm">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}