const express = require("express");
const multer = require("multer");

const router = express.Router();
const { ensureAuth, roleCheck } = require("../middleware/auth.middleware");
const {
  createCL,
  amApprove,
  amReturn,
  managerApprove,
  managerReturn,
  employeeApprove,
  employeeReturn,
  hrApprove,
  hrReturn,
  getAllCLs,
  getCLById,
  resubmitCL,
  deleteCL,
  flattenCL,
} = require("../controllers/cl.controller");
const { CompetencyLeveling, User, Position, Department, Competency, CLSubmission } = require("../models");

// ================= Multer Setup =================
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, "uploads/"); // make sure this folder exists
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      cb(null, uniqueSuffix + "-" + file.originalname);
    },
  }),
});

// ===================================================
// SUPERVISOR: Create new Competency Leveling (CL)
// ===================================================
router.post("/", ensureAuth, roleCheck("Supervisor"), createCL);

// ===================================================
// BATCH CREATE CL (supports file uploads)
// ===================================================
router.post(
  "/batch",
  ensureAuth,
  roleCheck(["Supervisor", "Manager", "AM", "HR"]),
  upload.any(), // now defined
  createCL
);

// ===================================================
// ASSISTANT MANAGER (AM): Approve / Return
// ===================================================
router.post("/:id/approve/am", ensureAuth, roleCheck("AM"), amApprove);
router.post("/:id/return/am", ensureAuth, roleCheck("AM"), amReturn);

// ===================================================
// MANAGER: Approve / Return
// ===================================================
router.post("/:id/approve/manager", ensureAuth, roleCheck("Manager"), managerApprove);
router.post("/:id/return/manager", ensureAuth, roleCheck("Manager"), managerReturn);

// ===================================================
// EMPLOYEE: Acknowledge / Return
// ===================================================
router.post("/:id/acknowledge", ensureAuth, roleCheck("Employee"), employeeApprove);
router.post("/:id/return/employee", ensureAuth, roleCheck("Employee"), employeeReturn);

// ===================================================
// HR: Final Approval / Return
// ===================================================
router.post("/:id/approve/hr", ensureAuth, roleCheck("HR"), hrApprove);
router.post("/:id/return/hr", ensureAuth, roleCheck("HR"), hrReturn);

// ===================================================
// FETCH DATA: List & View
// ===================================================
router.get(
  "/",
  ensureAuth,
  roleCheck(["Supervisor", "HR", "Manager", "AM"]),
  async (req, res) => {
    try {
      const cls = await CompetencyLeveling.findAll({
        include: [
          {
            model: User,
            as: "levelingEmployee",
            include: [
              { model: Position, as: "userPosition" },
              { model: Department, as: "userDepartment" },
            ],
          },
          { model: Competency, as: "competency" },
          {
            model: CLSubmission,
            as: "submission",
            attributes: ["id","employee_id","supervisor_id","total_score","status","created_at","updated_at"],
          },
        ],
      });

      res.json(cls.map(cl => flattenCL(cl)));
    } catch (err) {
      console.error("Error fetching CLs:", err);
      res.status(500).json({ error: "Failed to fetch CLs", details: err.message });
    }
  }
);

// ===================================================
// FETCH DATA: Batch CLs by IDs / filters
// ===================================================
router.post(
  "/batch/fetch",
  ensureAuth,
  roleCheck(["Supervisor", "Manager", "AM", "HR"]),
  async (req, res) => {
    try {
      const { ids, status, departmentId, submissionId } = req.body;

      let where = {};
      if (Array.isArray(ids) && ids.length) where.id = ids;
      if (status) where.status = status;
      if (departmentId) where["$employee.department_id$"] = departmentId;
      if (submissionId) where.submission_id = submissionId;

      const cls = await CompetencyLeveling.findAll({
        where,
        include: [
          {
            model: User,
            as: "employee",
            include: [
              { model: Position, as: "userPosition" },
              { model: Department, as: "userDepartment" },
            ],
          },
          { model: Competency, as: "competency" },
          {
            model: CLSubmission,
            as: "submission",
            attributes: ["id","employee_id","supervisor_id","total_score","status","created_at","updated_at"],
          },
        ],
      });

      res.json(cls.map(cl => flattenCL(cl)));
    } catch (err) {
      console.error("Error fetching CL batch:", err);
      res.status(500).json({ error: "Failed to fetch batch CLs", details: err.message });
    }
  }
);

// ===================================================
// RESUBMIT CL – Supervisor
// ===================================================
router.post("/:id/resubmit", ensureAuth, roleCheck("Supervisor"), resubmitCL);

// ===================================================
// VIEW SINGLE CL
// ===================================================
router.get("/:id", ensureAuth, async (req, res) => {
  try {
    const cl = await getCLById(req.params.id);
    res.json(flattenCL(cl));
  } catch (err) {
    console.error("Error fetching CL:", err);
    res.status(500).json({ error: "Failed to fetch CL", details: err.message });
  }
});

// ===================================================
// DELETE CL – Supervisor or HR
// Supervisors: allowed to delete CLs (department-independent)
// HR: allowed to delete CLs (subject to locked check)
// ===================================================
router.delete("/:id", ensureAuth, roleCheck(["Supervisor", "HR"]), deleteCL);

module.exports = router;
