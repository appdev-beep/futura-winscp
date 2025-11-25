// auth.routes.js

const express = require("express");
const {
  register,
  login,
  logout,
  profile,
  getAllUsers
} = require("../controllers/auth.controller");
const { ensureAuth, roleCheck } = require("../middleware/auth.middleware");

const router = express.Router();

// ==================================================
// 🔐 AUTH ROUTES
// ==================================================

// Register a new user
router.post("/register", register);

// Login existing user
router.post("/login", login);

// Logout (client should clear token)
router.post("/logout", logout);

// Get current logged-in user's profile
router.get("/profile", ensureAuth, profile);

// ==================================================
// 👥 USERS MANAGEMENT (Supervisor Dashboard & Above)
// Accessible by: Supervisor, AM, Manager, HR, Admin
// ==================================================
router.get(
  "/users",
  ensureAuth,
  roleCheck(["Supervisor", "AM", "Manager", "HR", "Admin"]),
  getAllUsers
);

// ==================================================
// 🧩 Example restricted route (HR only)
// ==================================================
router.get("/admin-only", ensureAuth, roleCheck("HR"), (req, res) => {
  res.json({ message: "Welcome HR, only you can access this route." });
});

module.exports = router;
