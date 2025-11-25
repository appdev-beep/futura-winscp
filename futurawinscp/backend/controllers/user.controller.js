// controllers/user.controller.js
const { Op } = require("sequelize");
const { User, Position, Department } = require("../models");

// ------------------------------
// Helper: Convert to safe public format
// ------------------------------
const toSafeUser = (user) => ({
  id: user.id,
  employee_id: user.employee_id,
  name: user.name,
  email: user.email,
  role: user.role,
  position: user.userPosition ? user.userPosition.title : null,      // Only title
  department: user.userDepartment ? user.userDepartment.name : null, // Only name
  created_at: user.created_at,
  updated_at: user.updated_at,
});

// ------------------------------
// Helper: Generate unique employee ID
// ------------------------------
function generateEmployeeId() {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `EMP-${year}-${rand}`;
}

// ------------------------------
// Create a new user account
// ------------------------------
exports.createUser = async (req, res) => {
  try {
    const { name, email, password, role, position_id, department_id } = req.body;

    // Validation
    if (!name || !email || !password || !role || !position_id || !department_id) {
      return res.status(400).json({ error: "All fields are required." });
    }

    const VALID_ROLES = ["Employee", "Supervisor", "AM", "Manager", "HR", "Admin"];
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ error: `Invalid role. Must be: ${VALID_ROLES.join(", ")}` });
    }

    const existing = await User.findOne({ where: { email } });
    if (existing) return res.status(400).json({ error: "Email already exists." });

    // Generate employee ID
    const employee_id = generateEmployeeId();

    // Create user
    const newUser = await User.create({
      employee_id,
      name,
      email,
      password,
      role,
      position_id,
      department_id,
    });

    // Fetch user with related position and department
    const createdUser = await User.findByPk(newUser.id, {
      include: [
        { model: Position, as: "userPosition", attributes: ["title"] },
        { model: Department, as: "userDepartment", attributes: ["name"] },
      ],
    });

    res.status(201).json({
      message: "User account created successfully.",
      user: toSafeUser(createdUser),
    });

  } catch (err) {
    console.error("❌ Create user error:", err);
    res.status(500).json({ error: "Failed to create user.", details: err.message });
  }
};

// ------------------------------
// Fetch all users
// ------------------------------
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.findAll({
      include: [
        { model: Position, as: "userPosition", attributes: ["title"] },
        { model: Department, as: "userDepartment", attributes: ["name"] },
      ],
      order: [["created_at", "DESC"]], // newest first
    });

    if (!users.length) {
      return res.status(404).json({ message: "No users found." });
    }

    res.json(users.map(toSafeUser));

  } catch (err) {
    console.error("❌ Get users error:", err);
    res.status(500).json({ error: "Failed to fetch users.", details: err.message });
  }
};
