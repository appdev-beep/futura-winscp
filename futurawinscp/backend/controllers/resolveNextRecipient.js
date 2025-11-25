// utils/resolveNextRecipient.js
const User = require("../models/user.model");

/**
 * Determine the next recipient in the workflow based on current status and return direction.
 * Covers both **CL** and **IDP** workflow rules.
 *
 * @param {Object} params
 * @param {"CL"|"IDP"} params.module
 * @param {string} params.statusFrom  // user's current step
 * @param {string} params.statusTo    // requested action result
 * @param {Object} params.actorUser
 * @param {Object} params.clOrIdp
 * @returns User ID or null if no valid next approver
 */
async function resolveNextRecipient({ module, statusFrom, statusTo, actorUser, clOrIdp }) {
  const employeeId = clOrIdp.employee_id;
  const employee = await User.findByPk(employeeId);
  if (!employee) return null;

  const departmentId = employee.department_id;

  // Determine department AM and Manager
  const am = await User.findOne({ where: { department_id: departmentId, role: "AM" } });
  const manager = await User.findOne({ where: { department_id: departmentId, role: "Manager" } });
  const hr = await getHR();

  const isSupervisor = actorUser.role === "Supervisor";
  const isAM = actorUser.role === "AM";
  const isManager = actorUser.role === "Manager";
  const isEmployee = actorUser.role === "Employee";
  const isHR = actorUser.role === "HR";

  // -------------------------------
  // FIX: Handle newly created CLs
  // -------------------------------
  if (statusFrom === "Supervisor_Created") {
    if (clOrIdp.status === "AM_Review") {
      return am ? am.id : manager?.id || null;
    }
    if (clOrIdp.status === "Manager_Review") {
      return manager?.id || null;
    }
  }

  // -------------------------------
  // APPROVAL PATH — Move forward
  // -------------------------------
  if (statusTo.includes("Review") || statusTo === "Supervisor_Review" || statusTo === "HR_Review") {
    switch (statusTo) {
      case "AM_Review":
        return am ? am.id : manager?.id || null;

      case "Manager_Review":
        return manager ? manager.id : null;

      case "Employee_Review":
        return employee.id;

      case "HR_Review":
        return hr?.id || null;

      case "Supervisor_Review":
        return clOrIdp.supervisor_id || null;

      default:
        return null;
    }
  }

  // -------------------------------
  // RETURN PATH — Move backward
  // -------------------------------
  if (statusTo === "Returned") {
    // Always return to Supervisor first
    return clOrIdp.supervisor_id || null;
  }

  return null;
}

// Helper: Get any HR user
async function getHR() {
  return await User.findOne({ where: { role: "HR" } });
}

module.exports = resolveNextRecipient;
