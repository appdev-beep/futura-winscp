// controllers/idp.controller.js
// IDP Controller - implements Option C workflow logic (dept.has_am + actual AM existence)
// - Workflow for IDP: Supervisor -> AM (if dept.has_am AND AM user exists) -> Manager -> Employee -> HR -> Supervisor -> HR (final)
// - Rejection handling: when rejected, returns to the last approver (the last user who approved).
// - All changes keep your naming and exports intact.

const IDP = require("../models/idp.model");
const CompetencyLeveling = require("../models/competencyLeveling.model");
const User = require("../models/user.model");
const Department = require("../models/department.model"); // assume you have this model; if not, adjust to fetch from DB properly
const { createNotification, resolveNextRecipient } = require("../utils/notification");

// -----------------------------
// Helper: validate department AM availability (Option C)
// - Use departments.has_am flag first
// - If has_am = true then ensure there is at least one user with role 'AM' in the department
// - If has_am = false → AM step should be skipped (Manager becomes next approver)
// - If has_am = true but no AM user exists → fail with clear message (admin action required)
async function resolveInitialIdpStatusAndCheckAM(departmentId) {
  // Fetch department to read has_am flag
  const dept = await Department.findByPk(departmentId);
  if (!dept) {
    throw new Error("Department not found for provided employee/supervisor");
  }

  // If department indicates it has AM, confirm there is an AM user assigned
  if (dept.has_am) {
    const amUser = await User.findOne({
      where: { department_id: departmentId, role: "AM" },
    });
    if (!amUser) {
      // Business rule per Option C: error instead of silently skipping
      // Admin must assign an AM or toggle has_am = false
      return { error: "Department configured to use an AM but no AM user is assigned. Please assign an AM or update department settings." };
    }
    return { initialStatus: "AM_Review", nextApproverId: amUser.id };
  }

  // No AM configured: skip AM step and go to Manager review
  return { initialStatus: "Manager_Review", nextApproverId: null };
}

// ==============================
// GENERIC WORKFLOW HELPERS
// ==============================

/**
 * approveIDP - generic approval helper used by role-specific endpoints
 * - ensures we calculate next recipient using the *prior* status (statusBefore)
 * - then update the IDP status and notify the resolved next approver
 *
 * @param {Request} req
 * @param {Response} res
 * @param {string} nextStatus - status to set after approval
 * @param {string} message - notification message to send
 */
async function approveIDP(req, res, nextStatus, message) {
  try {
    const idp = await IDP.findByPk(req.params.id, {
      include: { model: CompetencyLeveling, as: "cl" },
    });
    if (!idp) return res.status(404).json({ error: "IDP not found" });

    // Employee can only acknowledge / act on their own IDP when role = Employee
    if (req.user.role === "Employee" && idp.employee_id !== req.user.id) {
      return res.status(403).json({ error: "You can only approve/acknowledge your own IDP" });
    }

    // Allowed statuses to perform an approve action - inclusive list per your flow
    const allowed = [
      "AM_Review",
      "Manager_Review",
      "Employee_Review",
      "HR_Review",
      "Supervisor_Final",
      "HR_Final",
      "Returned",
      "Submitted",
    ];
    if (!allowed.includes(idp.status)) {
      return res.status(400).json({ error: `Cannot approve IDP at status "${idp.status}"` });
    }

    // Preserve the current status for routing and notifications (our "statusFrom")
    const statusFrom = idp.status;

    // Record an approval row in idp_approvals if you wish (not implemented here;
    // you may add a DB insert to idp_approvals to log approver / action / remarks)

    // Update status to the next one (atomic update)
    await idp.update({ status: nextStatus });

    // Resolve next recipient using statusFrom (previous) and statusTo (nextStatus)
    const nextId = await resolveNextRecipient({
      module: "IDP",
      statusFrom,
      statusTo: nextStatus,
      actorUser: req.user,
      clOrIdp: idp,
    });

    if (nextId) {
      await createNotification({
        senderId: req.user.id,
        recipientId: nextId,
        type: "approve",
        message,
        module: "IDP",
        relatedId: idp.id,
      });
    }

    // Return updated idp object (fresh)
    const updated = await IDP.findByPk(idp.id, { include: { model: CompetencyLeveling, as: "cl" } });
    res.json({ message, idp: updated });
  } catch (err) {
    console.error("Error approving IDP:", err);
    res.status(500).json({ error: "Error approving IDP", details: err.message });
  }
}

/**
 * returnIDP - generic return/reject helper
 * - sets status to "Returned" and sends notification to the previous approver
 * - business rule: returned item goes back to the *last approver* (the role/user who last approved),
 *   which resolveNextRecipient must determine based on statusFrom -> "Returned".
 */
async function returnIDP(req, res, message) {
  try {
    const idp = await IDP.findByPk(req.params.id, {
      include: { model: CompetencyLeveling, as: "cl" },
    });
    if (!idp) return res.status(404).json({ error: "IDP not found" });

    // Employee can only return their own IDP if role = Employee
    if (req.user.role === "Employee" && idp.employee_id !== req.user.id) {
      return res.status(403).json({ error: "You can only return your own IDP" });
    }

    const allowed = [
      "AM_Review",
      "Manager_Review",
      "Employee_Review",
      "HR_Review",
      "Supervisor_Final",
      "HR_Final",
      "Returned",
    ];
    if (!allowed.includes(idp.status)) {
      return res.status(400).json({ error: `Cannot return IDP at status "${idp.status}"` });
    }

    // Preserve current status for routing back to previous approver
    const statusFrom = idp.status;

    // Update status to Returned and set remarks
    const remarksText = req.body.remarks || message || "Returned for revision";
    await idp.update({
      status: "Returned",
      remarks: remarksText,
    });

    // Resolve the previous approver (resolveNextRecipient should interpret statusTo = "Returned" as "go back")
    const prevId = await resolveNextRecipient({
      module: "IDP",
      statusFrom,
      statusTo: "Returned",
      actorUser: req.user,
      clOrIdp: idp,
    });

    if (prevId) {
      await createNotification({
        senderId: req.user.id,
        recipientId: prevId,
        type: "return",
        message: `IDP #${idp.id} returned. Remarks: ${remarksText}`,
        module: "IDP",
        relatedId: idp.id,
      });
    }

    const updated = await IDP.findByPk(idp.id, { include: { model: CompetencyLeveling, as: "cl" } });
    res.json({ message: "IDP returned", idp: updated });
  } catch (err) {
    console.error("Error returning IDP:", err);
    res.status(500).json({ error: "Error returning IDP", details: err.message });
  }
}

// ==============================
// CREATE IDP (Supervisor) - updated logic
// - Validations:
//   1) CL must exist and be approved/locked
//   2) Supervisor must belong to same department as the employee (no cross-dept creation)
//   3) Department.has_am controls whether AM step exists; if true, ensure AM user exists
//   4) Enforce maximum 3 IDPs per CL
//   5) Enforce target_level must be exactly 1 higher than current CL level
// - After creation: set initial status dynamically (AM_Review or Manager_Review)
// - Notifications: send to the resolved next approver
async function createIDP(req, res) {
  try {
    const {
      clId,
      employeeId,
      competencyId,
      target_level,
      activity_type,
      activity_desc,
      evidence_path,
    } = req.body;

    // Basic input validation
    if (!clId || !employeeId || !competencyId || !target_level) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // Fetch CL and ensure it exists and is approved/locked
    const cl = await CompetencyLeveling.findByPk(clId);
    if (!cl) {
      return res.status(404).json({ error: "Related CL not found" });
    }

    // Business: CL must be approved/locked before IDP creation
    // (keeping your naming: cl.status and cl.locked)
    if (!(cl.status === "Approved" || cl.locked === true)) {
      return res.status(400).json({ error: "CL must be approved and locked before IDP creation" });
    }

    // Fetch employee to confirm department
    const employee = await User.findByPk(employeeId);
    if (!employee) return res.status(404).json({ error: "Employee not found" });

    // Ensure the supervisor creating the IDP belongs to the same department as the employee
    // (prevents cross-department IDP creation)
    if (req.user.department_id !== employee.department_id) {
      return res.status(403).json({ error: "Supervisor and employee must be in the same department to create IDP" });
    }

    // Enforce max 3 IDPs per CL
    const count = await IDP.count({ where: { clId } });
    if (count >= 3) return res.status(400).json({ error: "Maximum 3 IDPs per CL per cycle" });

    // Validate target level: must be one higher than CL.level
    // Note: CL model uses "level" field (not current_level)
    if (Number(target_level) - Number(cl.level) !== 1) {
      return res.status(400).json({ error: "Target level must be one higher than current" });
    }

    // Determine initial status & next approver using Option C:
    // - Read department.has_am (from departments table)
    // - If has_am = true => verify AM user exists. If not, return error.
    // - If has_am = false => skip AM and start with Manager_Review.
    const deptCheck = await resolveInitialIdpStatusAndCheckAM(employee.department_id);
    if (deptCheck && deptCheck.error) {
      return res.status(400).json({ error: deptCheck.error });
    }

    const initialStatus = deptCheck.initialStatus || "Manager_Review";

    // Create the IDP record with initial status determined above.
    const idp = await IDP.create({
      clId,
      employeeId,
      competencyId,
      target_level,
      activity_type,
      activity_desc,
      evidence_path,
      status: initialStatus,
    });

    // Resolve the actual next recipient (resolveNextRecipient expects clOrIdp to have employee_id)
    // Ensure we pass an object that resolveNextRecipient can read.
    const enrichedIdp = await IDP.findByPk(idp.id, { include: { model: CompetencyLeveling, as: "cl" } });

    const nextId = await resolveNextRecipient({
      module: "IDP",
      statusFrom: null,
      statusTo: initialStatus,
      actorUser: req.user,
      clOrIdp: enrichedIdp,
    });

    // Notify the next approver if found
    if (nextId) {
      await createNotification({
        senderId: req.user.id,
        recipientId: nextId,
        type: "system",
        message:
          initialStatus === "AM_Review"
            ? `New IDP #${idp.id} created and awaiting AM review.`
            : `New IDP #${idp.id} created and awaiting Manager review (no AM step).`,
        module: "IDP",
        relatedId: idp.id,
      });
    }

    res.status(201).json({
      message:
        initialStatus === "AM_Review"
          ? "IDP created and sent to Assistant Manager"
          : "IDP created and sent to Manager (AM skipped)",
      idp: enrichedIdp,
    });
  } catch (err) {
    console.error("Error creating IDP:", err);
    res.status(500).json({ error: "Error creating IDP", details: err.message });
  }
}

// ==============================
// ROLE-BASED HANDLERS (one-liners unchanged)
// - These call the generic approveIDP / returnIDP helpers above
// - We preserved your external function names exactly as requested
const amApprove = (req, res) => approveIDP(req, res, "Manager_Review", "IDP approved by AM → Manager");
const amReturn = (req, res) => returnIDP(req, res, "Returned by AM → Supervisor");

const managerApprove = (req, res) => approveIDP(req, res, "Employee_Review", "IDP approved by Manager → Employee");
const managerReturn = (req, res) => returnIDP(req, res, "Returned by Manager → AM");

const employeeAcknowledge = (req, res) => approveIDP(req, res, "HR_Review", "IDP acknowledged by Employee → HR");
const employeeReturn = (req, res) => returnIDP(req, res, "Returned by Employee → Manager");

const hrApprove = (req, res) => approveIDP(req, res, "Supervisor_Final", "IDP approved by HR → Supervisor Final");
const hrReturn = (req, res) => returnIDP(req, res, "Returned by HR → Employee");

const supervisorFinalApprove = (req, res) => approveIDP(req, res, "HR_Final", "IDP approved by Supervisor → HR Final");
const hrFinalApprove = (req, res) => approveIDP(req, res, "Completed", "IDP finalized by HR → Completed");

// ==============================
// VIEW FUNCTIONS (unchanged except for defensive checks)
async function getAllIDPs(req, res) {
  try {
    const where = req.user.role === "Employee" ? { employeeId: req.user.id } : {};
    const idps = await IDP.findAll({ where, order: [["created_at", "DESC"]] });
    res.json(idps);
  } catch (err) {
    console.error("Error in getAllIDPs:", err);
    res.status(500).json({ error: err.message });
  }
}

async function getIDPById(req, res) {
  try {
    const idp = await IDP.findByPk(req.params.id, {
      include: [{ model: CompetencyLeveling, as: "cl", attributes: ["id", "employee_id"] }],
    });
    if (!idp) return res.status(404).json({ error: "IDP not found" });

    // Ensure employees can only view their own IDP
    if (req.user.role === "Employee" && idp.employee_id !== req.user.id) {
      return res.status(403).json({ error: "Access denied to another employee's IDP" });
    }

    res.json(idp);
  } catch (err) {
    console.error("Error fetching IDP details:", err);
    res.status(500).json({ error: "Error fetching IDP details", details: err.message });
  }
}

// ==============================
// EXPORTS (unchanged)
module.exports = {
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
};
