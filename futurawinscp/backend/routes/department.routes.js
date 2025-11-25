const express = require("express");
const router = express.Router();
const { ensureAuth, roleCheck } = require("../middleware/auth.middleware");
const {
  getAllDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  deleteDepartment
} = require("../controllers/department.controller");

// GET all departments (accessible by all authenticated users)
router.get("/", ensureAuth, getAllDepartments);

// GET one department by ID
router.get("/:id", ensureAuth, getDepartmentById);

// CREATE new department (HR only)
router.post("/", ensureAuth, roleCheck("HR"), createDepartment);

// UPDATE a department (HR only)
router.put("/:id", ensureAuth, roleCheck("HR"), updateDepartment);

// DELETE a department (HR only)
router.delete("/:id", ensureAuth, roleCheck("HR"), deleteDepartment);

module.exports = router;
