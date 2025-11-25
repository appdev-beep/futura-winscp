//auth.controller.js

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/user.model");

const JWT_SECRET = process.env.JWT_SECRET || "JWT_SECRET";

// Role normalization map
const ROLE_MAP = {
  employee: "Employee",
  supervisor: "Supervisor",
  hr: "HR",
  m: "Manager",
  am: "AM",
  admin: "Admin",
  manager: "Manager",
  "assistant manager": "AM",
  Employee: "Employee",
  Supervisor: "Supervisor",
  HR: "HR",
  Manager: "Manager",
  AM: "AM",
  Admin: "Admin",
};

const VALID_ROLES = ["Employee", "Supervisor", "HR", "Manager", "AM", "Admin"];

/**
 * Generate safe user data (exclude sensitive fields)
 */
function toSafeUser(user) {
  return {
    id: user.id,
    employee_id: user.employee_id,
    name: user.name,
    email: user.email,
    role: user.role,
    position_id: user.position_id,
    department_id: user.department_id,
    createdAt: user.created_at,
    updatedAt: user.updated_at,
  };
}

/**
 * Generate Employee ID (e.g., EMP-2025-0012)
 */
function generateEmployeeId() {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `EMP-${year}-${rand}`;
}

/**
 * Register new user
 */
exports.register = async (req, res) => {
  try {
    let { name, email, password, role, position_id, department_id } = req.body;

    if (!name || !email || !password || !role || !position_id || !department_id) {
      return res.status(400).json({ error: "All fields are required." });
    }

    const normalized = ROLE_MAP[role.trim().toLowerCase()] || ROLE_MAP[role.trim()];
    if (!normalized || !VALID_ROLES.includes(normalized)) {
      return res
        .status(400)
        .json({ error: `Invalid role. Must be one of: ${VALID_ROLES.join(", ")}` });
    }

    const existing = await User.findOne({ where: { email } });
    if (existing) return res.status(400).json({ error: "User already exists." });

    const employee_id = generateEmployeeId();

    // Do not pre-hash here: the User model has hooks that will hash the password
    const user = await User.create({
      employee_id,
      name,
      email,
      password: password,
      role: normalized,
      position_id,
      department_id,
    });

    res.status(201).json({
      message: "User registered successfully.",
      user: toSafeUser(user),
    });
  } catch (err) {
    console.error("Registration error:", err);
    res.status(500).json({ error: "Registration failed.", details: err.message });
  }
};

/**
 * Login existing user
 */
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: "Email and password are required." });

    const user = await User.findOne({ where: { email } });
    if (!user) return res.status(400).json({ error: "Invalid credentials." });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ error: "Invalid credentials." });

    const payload = {
      id: user.id,
      role: user.role,
      dept: user.department_id,
      position: user.position_id,
    };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: "8h" });

    res.json({
      message: "Login successful.",
      token,
      user: toSafeUser(user),
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Login failed.", details: err.message });
  }
};

/**
 * Logout (client clears token)
 */
exports.logout = (req, res) => {
  res.json({ message: "Client should clear token." });
};

/**
 * Get current user profile
 */
exports.profile = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ error: "User not found." });

    res.json({ user: toSafeUser(user) });
  } catch (err) {
    console.error("Profile error:", err);
    res.status(500).json({ error: "Failed to load profile.", details: err.message });
  }
};

/**
 * Get all users (visible to Supervisor, HR, Manager, AM, Admin)
 */
exports.getAllUsers = async (req, res) => {
  try {
    // Accept both "AM" and "Assistant Manager" for Assistant Manager role
    const allowedRoles = ["Supervisor", "HR", "Manager", "AM", "Assistant Manager", "Admin"];
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: "Unauthorized access. Please login as Assistant Manager." });
    }

    const users = await User.findAll({
      attributes: [
        "id",
        "employee_id",
        "name",
        "email",
        "role",
        "position_id",
        "department_id",
        "created_at",
        "updated_at",
      ],
      order: [["id", "ASC"]],
    });

    if (!users.length) return res.status(404).json({ message: "No users found." });

    res.json(users);
  } catch (err) {
    console.error("Fetch users error:", err);
    res.status(500).json({ error: "Failed to fetch users.", details: err.message });
  }
};
