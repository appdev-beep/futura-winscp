const express = require("express");
const router = express.Router();
const { ensureAuth, roleCheck } = require("../middleware/auth.middleware");

const {
  createCompetency,
  getCompetencyById,
  getAllCompetencies,
  getCompetenciesByDepartment
} = require("../controllers/competency.controller");

// Fetch competencies by department (must be before "/:id" to avoid conflicts)
router.get(
  "/department/:id",
  ensureAuth,
  roleCheck(["Supervisor", "Manager"]),
  getCompetenciesByDepartment
);

// HR creates a competency
router.post(
  "/",
  ensureAuth,
  roleCheck("HR"),
  createCompetency
);

// HR, Managers, and Supervisors can view all competencies
router.get(
  "/",
  ensureAuth,
  roleCheck(["HR", "Manager", "Supervisor", "Assistant Manager"]),
  getAllCompetencies
);

// Any authenticated user can view a competency by ID
router.get(
  "/:id",
  ensureAuth,
  getCompetencyById
);

module.exports = router;
