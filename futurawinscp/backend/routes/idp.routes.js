const express = require("express");
const router = express.Router();
const { ensureAuth, roleCheck } = require("../middleware/auth.middleware");
const {
  createIDP,
  amApprove,
  amReturn,
  managerApprove,
  managerReturn,
  employeeAcknowledge,
  employeeReturn,
  hrApprove,
  hrReturn,
  supervisorFinalApprove,
  hrFinalApprove,
  getAllIDPs,
  getIDPById,
} = require("../controllers/idp.controller");

// SUPERVISOR → Creates IDP (after CL approved)
router.post("/", ensureAuth, roleCheck("Supervisor"), createIDP);

// ASSISTANT MANAGER → Approve / Return
router.post("/:id/approve/am", ensureAuth, roleCheck("AM"), amApprove);
router.post("/:id/return/am", ensureAuth, roleCheck("AM"), amReturn);

// MANAGER → Approve / Return
router.post("/:id/approve/manager", ensureAuth, roleCheck("Manager"), managerApprove);
router.post("/:id/return/manager", ensureAuth, roleCheck("Manager"), managerReturn);

// EMPLOYEE → Acknowledge / Return
router.post("/:id/acknowledge", ensureAuth, roleCheck("Employee"), employeeAcknowledge);
router.post("/:id/return/employee", ensureAuth, roleCheck("Employee"), employeeReturn);

// HR INITIAL REVIEW → Approve / Return
router.post("/:id/approve/hr", ensureAuth, roleCheck("HR"), hrApprove);
router.post("/:id/return/hr", ensureAuth, roleCheck("HR"), hrReturn);

// SUPERVISOR FINAL VALIDATION (After HR INITIAL)
router.post("/:id/approve/supervisor-final", ensureAuth, roleCheck("Supervisor"), supervisorFinalApprove);

// HR FINAL APPROVAL (Closure)
router.post("/:id/approve/hr-final", ensureAuth, roleCheck("HR"), hrFinalApprove);

// FETCH LIST OF IDPs (filters handled in controller)
router.get("/", ensureAuth, getAllIDPs);

// FETCH SINGLE IDP (access handled in controller)
router.get("/:id", ensureAuth, getIDPById);

module.exports = router;
