// routes/users.routes.js
const express = require("express");
const { Op } = require("sequelize");
const router = express.Router();

const { ensureAuth } = require("../middleware/auth.middleware");
const { roleCheck, adminOnly } = require("../middleware/role.middleware");
const { User, Position, Department, CompetencyLeveling, CLSubmission } = require("../models");

// ✅ Convert UI role label to ENUM value
const normalizeRole = (role) => {
  if (role === "Assistant Manager") return "AM";
  return role;
};

// ================================================================
// GET all users
// ================================================================
router.get(
  "/",
  ensureAuth,
  roleCheck(["Supervisor", "AM", "Manager", "HR", "Admin"]),
  async (req, res) => {
    try {
      const users = await User.findAll({
        include: [
          { model: Position, as: "userPosition", attributes: ["title"] },
          { model: Department, as: "userDepartment", attributes: ["name"] },
        ],
        order: [["name", "ASC"]],
      });

      const mappedUsers = users.map((user) => ({
        id: user.id,
        employee_id: user.employee_id,
        name: user.name,
        email: user.email,
        role: user.role,
        position_id: user.position_id,
        position_title: user.userPosition ? user.userPosition.title : null,
        department_id: user.department_id,
        department_name: user.userDepartment ? user.userDepartment.name : null,
        created_at: user.created_at,
      }));

      res.status(200).json(mappedUsers);
    } catch (err) {
      console.error("Error fetching users:", err);
      res.status(500).json({ error: "Error fetching users." });
    }
  }
);

// ================================================================
// GET single user by ID
// ================================================================
router.get("/:id", ensureAuth, async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id, {
      include: [
        { model: Position, as: "userPosition", attributes: ["title"] },
        { model: Department, as: "userDepartment", attributes: ["name"] },
      ],
    });

    if (!user) return res.status(404).json({ error: "User not found." });

    if (req.user.role === "Employee" && req.user.id !== user.id) {
      return res
        .status(403)
        .json({ error: "Access denied to another user's profile." });
    }

    res.json({
      id: user.id,
      employee_id: user.employee_id,
      name: user.name,
      email: user.email,
      role: user.role,
      position_id: user.position_id,
      position_title: user.userPosition ? user.userPosition.title : null,
      department_id: user.department_id,
      department_name: user.userDepartment ? user.userDepartment.name : null,
      created_at: user.created_at,
    });
  } catch (err) {
    console.error("Error fetching user:", err);
    res.status(500).json({ error: "Error fetching user." });
  }
});

// ================================================================
// CREATE new user
// ================================================================
router.post("/create", ensureAuth, adminOnly, async (req, res) => {
  try {
    let {
      employee_id,
      name,
      email,
      password,
      role = "Employee",
      position_id,
      department_id,
    } = req.body;

    if (
      !employee_id ||
      !name ||
      !email ||
      !password ||
      !position_id ||
      !department_id
    ) {
      return res.status(400).json({ error: "All fields are required." });
    }

    role = normalizeRole(role);

    const existingUser = await User.findOne({
      where: { [Op.or]: [{ employee_id }, { email }] },
    });
    if (existingUser) {
      return res
        .status(400)
        .json({ error: "Employee ID or email already exists." });
    }

    const newUser = await User.create({
      employee_id,
      name,
      email,
      password,
      role,
      position_id,
      department_id,
    });

    // Fetch associations
    const createdUser = await User.findByPk(newUser.id, {
      include: [
        { model: Position, as: "userPosition", attributes: ["title"] },
        { model: Department, as: "userDepartment", attributes: ["name"] },
      ],
    });

    res.status(201).json({
      message: "User account created successfully.",
      user: {
        id: createdUser.id,
        employee_id: createdUser.employee_id,
        name: createdUser.name,
        email: createdUser.email,
        role: createdUser.role,
        position_id: createdUser.position_id,
        position_title: createdUser.userPosition
          ? createdUser.userPosition.title
          : null,
        department_id: createdUser.department_id,
        department_name: createdUser.userDepartment
          ? createdUser.userDepartment.name
          : null,
        created_at: createdUser.created_at,
      },
    });
  } catch (err) {
    console.error("Error creating user:", err);
    res.status(500).json({ error: "Error creating user account." });
  }
});

// ================================================================
// UPDATE existing user
// ================================================================
router.put("/:id", ensureAuth, adminOnly, async (req, res) => {
  try {
    const { name, email, role, position_id, department_id } = req.body;
    const user = await User.findByPk(req.params.id);

    if (!user) return res.status(404).json({ error: "User not found." });

    user.name = name || user.name;
    user.email = email || user.email;
    user.role = role ? normalizeRole(role) : user.role;
    user.position_id = position_id || user.position_id;
    user.department_id = department_id || user.department_id;

    await user.save();

    const updatedUser = await User.findByPk(user.id, {
      include: [
        { model: Position, as: "userPosition", attributes: ["title"] },
        { model: Department, as: "userDepartment", attributes: ["name"] },
      ],
    });

    res.json({
      message: "User updated successfully.",
      user: {
        id: updatedUser.id,
        employee_id: updatedUser.employee_id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        position_id: updatedUser.position_id,
        position_title: updatedUser.userPosition
          ? updatedUser.userPosition.title
          : null,
        department_id: updatedUser.department_id,
        department_name: updatedUser.userDepartment
          ? updatedUser.userDepartment.name
          : null,
        created_at: updatedUser.created_at,
      },
    });
  } catch (err) {
    console.error("Error updating user:", err);
    res.status(500).json({ error: "Error updating user." });
  }
});

// ================================================================
// DELETE user
// ================================================================
router.delete("/:id", ensureAuth, adminOnly, async (req, res) => {
  try {
    const userId = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(userId)) return res.status(400).json({ error: "Invalid user id." });

    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: "User not found." });

    // Safely count related records (guard against missing/undefined models)
    let levelingCount = 0;
    let submissionCount = 0;

    if (typeof CompetencyLeveling !== "undefined" && CompetencyLeveling && typeof CompetencyLeveling.count === "function") {
      levelingCount = await CompetencyLeveling.count({ where: { employee_id: userId } });
    }

    if (typeof CLSubmission !== "undefined" && CLSubmission && typeof CLSubmission.count === "function") {
      submissionCount = await CLSubmission.count({ where: { employee_id: userId } });
    }

    if (levelingCount > 0 || submissionCount > 0) {
      return res.status(400).json({ error: "Cannot delete user: existing competency leveling or submission records found." });
    }

    await user.destroy();
    res.json({ message: "User deleted successfully." });
  } catch (err) {
    console.error("Error deleting user:", err && err.stack ? err.stack : err);
    res.status(500).json({ error: "Error deleting user." });
  }
});

// ================================================================
// GET current logged-in user's profile
// ================================================================
router.get("/me/profile", ensureAuth, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, {
      include: [
        { model: Position, as: "userPosition", attributes: ["title"] },
        { model: Department, as: "userDepartment", attributes: ["name"] },
      ],
    });

    res.json({
      id: user.id,
      employee_id: user.employee_id,
      name: user.name,
      email: user.email,
      role: user.role,
      position_id: user.position_id,
      position_title: user.userPosition ? user.userPosition.title : null,
      department_id: user.department_id,
      department_name: user.userDepartment ? user.userDepartment.name : null,
      created_at: user.created_at,
    });
  } catch (err) {
    console.error("Error fetching profile:", err);
    res.status(500).json({ error: "Error fetching profile." });
  }
});

module.exports = router;
