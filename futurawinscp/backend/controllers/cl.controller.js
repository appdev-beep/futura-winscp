// controllers/cl.controller.js
const {
  sequelize,
  CLSubmission,
  CompetencyLeveling,
  CompetencyWorkflowStep,
  User,
  Competency,
  Department,
  Position,
  PositionCompetency,
} = require("../models");
const { Op } = require("sequelize");
const multer = require("multer");
const upload = multer({ dest: "uploads/" }); // configure storage if needed
const { createNotification, resolveNextRecipient } = require("../utils/notification");


// ---------------------------
// Shared includes & helpers
// ---------------------------
const getEmployeeInclude = () => [
  {
    model: User,
    as: "employee",
    attributes: ["id", "name", "email", "department_id", "position_id"],
    include: [
      { model: Position, as: "userPosition", attributes: ["id", "title"] },
      { model: Department, as: "userDepartment", attributes: ["id", "name", "has_am"] },
    ],
  },
];

const getCompetencyInclude = () => ({ model: Competency, as: "competency", attributes: ["id", "name"] });

const toNumberOrNull = (v) => (v == null || v === "" ? null : Number(v));


//this views the info of the info hahahahahshsshsh
function flattenCL(clSubmission, employee = null) {
  const json =
    typeof clSubmission.toJSON === "function"
      ? clSubmission.toJSON()
      : clSubmission;

  // ---------------------------
  // EMPLOYEE INFO (SAFE)
  // ---------------------------
  let employeeData = json.employee || json.levelingEmployee || employee;
  if (!employeeData) {
    employeeData = {
      id: json.employee_id || null,
      name: "Unknown",
      email: "No email",
      position_id: json.position_id || null,
      department_id: json.department_id || null,
      userPosition: { id: null, title: "Unknown Position" },
      userDepartment: { id: null, name: "Unknown" },
    };
  }

  const position = employeeData.userPosition || {
    id: employeeData.position_id || null,
    title: "Unknown Position", // Fallback if position is not found
  };

  const department = employeeData.userDepartment || {
    id: employeeData.department_id || null,
    name: "Unknown", // Fallback if department is not found
  };

  // ---------------------------
  // COMPETENCIES (SAFE + MPLR)
  // ---------------------------
  let competencies = [];
  if (Array.isArray(json.competencies) && json.competencies.length > 0) {
    competencies = json.competencies.map((c) => ({
      id: c.id ?? null,
      competency_id: c.competency_id ?? c.competency?.id ?? null,
      competency: c.competency?.name || "No Name",
      level: c.level ?? null,
      mplr: c.mplr ?? c.required_level ?? 1,
      weight: c.weight ?? null,
      final_score: c.final_score ?? null,
      justification: c.justification ?? null,
      comments: c.comments ?? null,
      attachment: c.attachment ?? null,
    }));
  } else if (
    json.competency ||
    json.level != null ||
    json.weight != null ||
    json.final_score != null
  ) {
    competencies = [
      {
        id: json.id ?? null,
        competency_id: json.competency_id ?? json.competency?.id ?? null,
        competency: json.competency?.name || "No Name",
        level: json.level ?? null,
        mplr: json.mplr ?? json.required_level ?? 1,
        weight: json.weight ?? null,
        final_score: json.final_score ?? null,
        justification: json.justification ?? null,
        comments: json.comments ?? null,
        attachment: json.attachment ?? null,
      },
    ];
  }

  // ---------------------------
  // STATUS + TOTAL SCORE
  // ---------------------------
  const finalStatus = json.submission?.status || json.status || "Pending"; // Default to "Pending"
  const finalTotal = json.submission?.total_score || json.total_score || null;

  return {
    submissionId: json.submission_id || json.id || null,
    employee_id: employeeData.id,
    employee_name: employeeData.name,
    employee_email: employeeData.email,
    position_id: position.id,
    position_title: position.title,
    department_id: department.id,
    department_name: department.name,
    status: finalStatus,
    total_score: finalTotal,
    competencies,
    created_at: json.created_at ?? null,
    updated_at: json.updated_at ?? null,
  };
}






// determine the next status after supervisor submission based on department.has_am
async function determineNextStatusForSubmission(employee) {
  const dept = employee.userDepartment;
  if (!dept) {
    const department = await Department.findByPk(employee.department_id);
    if (!department) throw new Error("Employee department not found");
    return department.has_am ? "AM_Review" : "Manager_Review";
  }
  return dept.has_am ? "AM_Review" : "Manager_Review";
}

// find the approver user id for a given status and employee
async function findApproverIdForStatus(employee, status) {
  // status expected: "AM_Review" | "Manager_Review" | "Employee_Review" | "HR_Review"
  if (status === "AM_Review") {
    const am = await User.findOne({ where: { department_id: employee.department_id, role: "AM" } });
    return am ? am.id : null;
  }
  if (status === "Manager_Review") {
    const mgr = await User.findOne({ where: { department_id: employee.department_id, role: "Manager" } });
    return mgr ? mgr.id : null;
  }
  if (status === "Employee_Review") {
    return employee.id;
  }
  if (status === "HR_Review") {
    const hr = await User.findOne({ where: { role: "HR" } }); // global HR, adjust if HR per dept exists
    return hr ? hr.id : null;
  }
  return null;
}

// create workflow steps for a given leveling record (array of step objects)
// steps: [{ step_order, role, approver_id }, ...]
async function createWorkflowStepsForLeveling(levelingId, steps, t) {
  if (!Array.isArray(steps) || steps.length === 0) return;
  const payload = steps.map((s) => ({ ...s, leveling_id: levelingId }));
  await CompetencyWorkflowStep.bulkCreate(payload, { transaction: t });
}

async function createCL(req, res) {
  try {
    console.log("📌 Incoming CL Payload:", req.body);
    console.log("📌 Incoming CL Files:", req.files);

    const rawEntries = req.body.entries || req.body;
    const entries = Array.isArray(rawEntries) ? rawEntries : [rawEntries];

    if (!entries.length)
      return res.status(400).json({ error: "No CL entries provided." });

    const results = [];

    const SUBMISSION_STATUS = [
      "Pending",
      "AM_Review",
      "Manager_Review",
      "Approved",
      "Rejected"
    ];

    const LEVELING_STATUS = [
      "Supervisor_Review",
      "AM_Review",
      "Manager_Review",
      "Employee_Review",
      "HR_Review",
      "Supervisor_Revision",
      "Approved",
      "Rejected",
      "Locked"
    ];

    for (const entry of entries) {
      const { employeeId, competencies } = entry;

      const sanitizedCompetencies = competencies
        ? Object.values(competencies).filter(c => c && Number(c.competencyId))
        : [];

      if (!employeeId || !sanitizedCompetencies.length) {
        results.push({ entry, status: "Rejected", error: "Invalid entry" });
        continue;
      }

      const t = await sequelize.transaction();

      try {
        const empId = Number(employeeId);
        const employee = await User.findByPk(empId, {
          include: getEmployeeInclude()[0].include,
          transaction: t
        });

        if (!employee) throw new Error("Employee not found");
        if (req.user.department_id !== employee.department_id)
          throw new Error("Supervisor and employee must be in same department");

        // ⭐ DETERMINE SUBMISSION STATUS BASED ON ROLE
        let nextStatus = "Pending";
        
        // Set status based on supervisor's role and department structure
        if (req.user.role === "Supervisor") {
          const hasAM = employee.userDepartment?.has_am;
          nextStatus = hasAM ? "AM_Review" : "Manager_Review";
        }

        if (!SUBMISSION_STATUS.includes(nextStatus)) nextStatus = "Pending";

        // ⭐ CREATE SUBMISSION WITH PROPER STATUS
        const submission = await CLSubmission.create(
          {
            employee_id: empId,
            supervisor_id: req.user.id,
            total_score: 0,
            status: nextStatus // Set determined status
          },
          { transaction: t }
        );

        let totalScore = 0;
        const createdCLs = [];

        // ⭐ CREATE COMPETENCY LEVELING ROWS
        for (const c of sanitizedCompetencies) {
          const compId = Number(c.competencyId);
          const level = Number(c.level) || 1;

          const posComp = await PositionCompetency.findOne({
            where: {
              position_id: employee.position_id,
              competency_id: compId
            },
            transaction: t
          });

          const mplr = posComp?.required_level || 1;
          const weightVal = posComp?.weight ?? 100;
          const finalScore = (level / mplr) * (weightVal / 100);

          totalScore += finalScore;

          // ⭐ FIXED: competency_leveling.status MUST MATCH submission.status
          const competencyStatus =
            req.user.role === "Supervisor"
              ? "Supervisor_Review"
              : nextStatus; // Set appropriate competency status

          const newCL = await CompetencyLeveling.create(
            {
              submission_id: submission.id,
              employee_id: empId,
              supervisor_id: req.user.id,
              competency_id: compId,
              level,
              justification: c.justification || null,
              mplr,
              weight: weightVal,
              final_score: finalScore.toFixed(2),
              status: competencyStatus, // Set correct competency status
              acknowledged: false,
              locked: false
            },
            { transaction: t }
          );

          const file = req.files?.find(
            f => f.fieldname === `entries[0][competencies][${compId}][attachment]`
          );

          if (file) {
            newCL.attachment = file.path;
            await newCL.save({ transaction: t });
          }

          createdCLs.push(newCL);
        }

        // ⭐ UPDATE SUBMISSION SCORE
        submission.total_score = totalScore.toFixed(2);
        await submission.save({ transaction: t });

        await t.commit();

        results.push({
          entry,
          status: "success",
          submissionId: submission.id,
          clRecords: createdCLs,
          totalScore: totalScore.toFixed(2)
        });
      } catch (err) {
        await t.rollback();
        console.error("❌ Transaction rolled back:", err.message);
        results.push({ entry, status: "Rejected", error: err.message });
      }
    }

    return res.status(201).json({ message: "CL processing complete.", results });

  } catch (err) {
    console.error("Unified CL Error:", err);
    return res.status(500).json({
      error: "Failed to process CL",
      details: err.message
    });
  }
}








// ---------------------------
// Generic approve / return helpers
// ---------------------------

async function approveCL(req, res, nextStatus, actionMessage) {
  const t = await sequelize.transaction();
  try {
    // Fetch the submission, all competencies, and employee
    const submission = await CLSubmission.findByPk(req.params.id, {
      include: [
        { model: CompetencyLeveling, as: "competencies", include: [getCompetencyInclude()] },
        ...getEmployeeInclude(),
      ],
      transaction: t,
    });

    if (!submission) {
      await t.rollback();
      return res.status(404).json({ error: "Submission not found" });
    }

    // Check if the submission is locked (cannot be modified)
    if (submission.locked) {
      await t.rollback();
      return res.status(400).json({ error: "Submission is locked and cannot be modified." });
    }

    // If the status is already approved, prevent further approval
    if (submission.status === "Approved") {
      await t.rollback();
      return res.status(400).json({ error: "This submission is already approved." });
    }

    const employee = submission.employee;
    const currentStatus = submission.status;

    // Update all competencies in this submission
    for (const cl of submission.competencies) {
      await cl.update({ status: nextStatus }, { transaction: t });

      // Update workflow step for this competency
      const step = await CompetencyWorkflowStep.findOne({
        where: { leveling_id: cl.id, role: resolveRoleFromStatus(currentStatus), status: "Pending" },
        transaction: t,
      });
      if (step) await step.update({ status: "Approved", approver_id: req.user.id }, { transaction: t });
    }

    // Find the next approver and send notification if necessary
    const nextApproverId = await findApproverIdForStatus(employee, nextStatus);
    if (nextApproverId) {
      await createNotification({
        senderId: req.user.id,
        recipientId: nextApproverId,
        type: "approve",
        message: `${actionMessage} #${submission.id}`,
        module: "CL",
        relatedId: submission.id,
      }, t);
    }

    // Calculate total score
    const totalScore = submission.competencies.reduce((sum, c) => {
      const score = Number(c.final_score || 0);
      return !isNaN(score) ? sum + score : sum;
    }, 0);

    // Update submission with new total score and status
    await submission.update({ total_score: totalScore.toFixed(2), status: nextStatus }, { transaction: t });

    // Commit transaction
    await t.commit();

    // Reload submission with updated data
    const updated = await CLSubmission.findByPk(submission.id, {
      include: [
        { model: CompetencyLeveling, as: "competencies", include: [getCompetencyInclude()] },
        ...getEmployeeInclude(),
      ],
    });

    return res.json({ message: actionMessage, submission: updated, totalScore });

  } catch (err) {
    // Rollback transaction in case of error
    if (t) await t.rollback();
    console.error("Error approving submission:", err.message);  // Log detailed error for debugging
    return res.status(500).json({
      error: "Error approving submission",
      details: err.message,
    });
  }
}




async function returnCL(req, res, remarksMessage) {
  const t = await sequelize.transaction();
  try {
    const submission = await CLSubmission.findByPk(req.params.id, {
      include: [{ model: CompetencyLeveling, as: "competencies" }, ...getEmployeeInclude()],
      transaction: t
    });
    
    if (!submission) {
      await t.rollback();
      return res.status(404).json({ error: "Submission not found" });
    }
    
    if (submission.locked) {
      await t.rollback();
      return res.status(400).json({ error: "Submission is locked and cannot be returned." });
    }

    const remarksText = (req.body && req.body.remarks) || remarksMessage || "Returned for revision";
    const previousStatus = submission.status;
    const lastReturnedById = req.user.id;

    // Update all competencies in submission
    for (const cl of submission.competencies) {
      await cl.update({
        previousStatus,
        lastReturnedById,
        status: "Supervisor_Revision", // Mark as "Supervisor_Revision"
        remarks: remarksText,
        acknowledged: false
      }, { transaction: t });

      // Mark workflow step as rejected
      const step = await CompetencyWorkflowStep.findOne({
        where: { leveling_id: cl.id, role: resolveRoleFromStatus(previousStatus), status: "Pending" },
        transaction: t
      });
      if (step) await step.update({ status: "Rejected", approver_id: req.user.id }, { transaction: t });
    }

    // Notify supervisor once
    if (submission.supervisor_id) {
      await createNotification({
        senderId: req.user.id,
        recipientId: submission.supervisor_id,
        type: "return",
        message: `Submission #${submission.id} returned for revision. Remarks: ${remarksText}`,
        module: "CL",
        relatedId: submission.id
      }, t);
    }

    await t.commit();

    const updated = await CLSubmission.findByPk(submission.id, {
      include: [{ model: CompetencyLeveling, as: "competencies", include: [getCompetencyInclude()] }, ...getEmployeeInclude()]
    });

    return res.json({ message: "Submission returned successfully for revision.", submission: updated });
  } catch (err) {
    if (t) await t.rollback();
    console.error("Error returning submission:", err);
    return res.status(500).json({ error: "Error returning submission", details: err.message });
  }
}


// helper: map status to role string used in workflow steps
function resolveRoleFromStatus(status) {
  switch (status) {
    case "Supervisor_Review":
      return "Supervisor";
    case "AM_Review":
      return "AM";
    case "Manager_Review":
      return "Manager";
    case "Employee_Review":
      return "Employee";
    case "HR_Review":
      return "HR";
    default:
      return null;
  }
}

// ---------------------------
// Route helpers (keep names unchanged)
// ---------------------------
const amApprove = (req, res) => approveCL(req, res, "Manager_Review", "CL approved by AM. Pending Manager review.");
const amReturn = (req, res) => returnCL(req, res, "Returned by AM for revision");
const managerApprove = (req, res) => approveCL(req, res, "Employee_Review", "CL approved by Manager. Awaiting employee acknowledgement.");
const managerReturn = (req, res) => returnCL(req, res, "Returned by Manager for revision");
const employeeReturn = (req, res) => returnCL(req, res, "Returned by Employee for revision");
const hrReturn = (req, res) => returnCL(req, res, "Returned by HR for revision");

async function employeeApprove(req, res) {
  const t = await sequelize.transaction();
  try {
    const cl = await CompetencyLeveling.findByPk(req.params.id, { include: getEmployeeInclude(), transaction: t });
    if (!cl) {
      await t.rollback();
      return res.status(404).json({ error: "CL not found" });
    }
    if (cl.locked) {
      await t.rollback();
      return res.status(400).json({ error: "CL is locked and cannot be acknowledged." });
    }

    const statusFrom = cl.status;
    await cl.update({ status: "HR_Review", acknowledged: true }, { transaction: t });

    // mark employee step approved
    const step = await CompetencyWorkflowStep.findOne({
      where: { leveling_id: cl.id, role: "Employee", status: "Pending" },
      transaction: t,
    });
    if (step) await step.update({ status: "Approved", approver_id: req.user.id }, { transaction: t });

    const nextId = await findApproverIdForStatus(cl.employee, "HR_Review");
    if (nextId) {
      await createNotification({ senderId: req.user.id, recipientId: nextId, type: "approve", message: `CL #${cl.id} acknowledged by Employee. Pending HR review.`, module: "CL", relatedId: cl.id }, t);
    }

    await t.commit();

    const updated = await CompetencyLeveling.findByPk(cl.id, { include: [...getEmployeeInclude(), getCompetencyInclude()] });
    return res.json({ message: "CL acknowledged and sent to HR", cl: flattenCL(updated) });
  } catch (err) {
    if (t) await t.rollback();
    console.error("Error acknowledging CL by Employee:", err);
    return res.status(500).json({ error: "Error acknowledging CL by Employee", details: err.message });
  }
}

async function hrApprove(req, res) {
  const t = await sequelize.transaction();
  try {
    const cl = await CompetencyLeveling.findByPk(req.params.id, { include: getEmployeeInclude(), transaction: t });
    if (!cl) {
      await t.rollback();
      return res.status(404).json({ error: "CL not found" });
    }
    if (cl.locked) {
      await t.rollback();
      return res.status(400).json({ error: "CL is already finalized." });
    }

    await cl.update({ status: "Approved", locked: true }, { transaction: t });

    // mark HR step approved
    const step = await CompetencyWorkflowStep.findOne({
      where: { leveling_id: cl.id, role: "HR", status: "Pending" },
      transaction: t,
    });
    if (step) await step.update({ status: "Approved", approver_id: req.user.id }, { transaction: t });

    if (cl.employee_id) {
      await createNotification({ senderId: req.user.id, recipientId: cl.employee_id, type: "approve", message: `CL #${cl.id} approved and locked by HR.`, module: "CL", relatedId: cl.id }, t);
    }

    await t.commit();

    const updated = await CompetencyLeveling.findByPk(cl.id, { include: [...getEmployeeInclude(), getCompetencyInclude()] });
    return res.json({ message: "CL approved and finalized by HR", cl: flattenCL(updated) });
  } catch (err) {
    if (t) await t.rollback();
    console.error("Error approving CL by HR:", err);
    return res.status(500).json({ error: "Error approving CL by HR", details: err.message });
  }
}

// ---------------------------
// Resubmit returned CL
// ---------------------------
async function resubmitCL(req, res) {
  const t = await sequelize.transaction();
  try {
    const cl = await CompetencyLeveling.findByPk(req.params.id, { include: [...getEmployeeInclude(), getCompetencyInclude()], transaction: t });
    if (!cl) {
      await t.rollback();
      return res.status(404).json({ error: "CL not found." });
    }

    if (!cl.previousStatus || !cl.lastReturnedById) {
      await t.rollback();
      return res.status(400).json({ error: "This CL cannot be resubmitted; no return info found." });
    }

    const resumeStatus = cl.previousStatus;
    const previousReviewerId = cl.lastReturnedById;

    await cl.update({ status: resumeStatus, remarks: null, acknowledged: false, previousStatus: null, lastReturnedById: null }, { transaction: t });

    // mark the workflow step for the resumeStatus back to Pending (if exists)
    const step = await CompetencyWorkflowStep.findOne({
      where: { leveling_id: cl.id, role: resolveRoleFromStatus(resumeStatus) },
      transaction: t,
    });
    if (step) {
      await step.update({ status: "Pending" }, { transaction: t });
    }

    if (previousReviewerId) {
      await createNotification({ senderId: req.user.id, recipientId: previousReviewerId, type: "system", message: `CL #${cl.id} has been resubmitted and is now back in your review queue.`, module: "CL", relatedId: cl.id }, t);
    }

    await t.commit();

    const updatedCL = await CompetencyLeveling.findByPk(cl.id, { include: [...getEmployeeInclude(), getCompetencyInclude()] });
    return res.json({ message: "CL resubmitted successfully.", cl: flattenCL(updatedCL) });
  } catch (err) {
    if (t) await t.rollback();
    console.error("Error resubmitting CL:", err);
    return res.status(500).json({ error: "Failed to resubmit CL", details: err.message });
  }
}

// ---------------------------
// List & read endpoints
// ---------------------------
async function getAllCLs(req, res) {
  try {
    const role = req.user.role;
    const deptId = req.user.department_id;
    const empId = req.user.id;

    // Correct mapping based on your DB + workflow
    const statusMap = {
      Supervisor: ["Pending"],                // Supervisor sees only pending (before AM/Manager review)
      AM: ["AM_Review"],                      // AM sees AM_Review
      Manager: ["Manager_Review"],            // Manager sees Manager_Review
      HR: ["Approved", "Rejected"],           // HR sees final outcomes
      Employee: ["Pending", "Approved", "Rejected"] // Employee sees own results
    };

    const allowedStatuses = statusMap[role];
    if (!allowedStatuses)
      return res.status(400).json({ error: "Invalid role" });

    // We filter SUBMISSIONS (not leveling)
    // Default: filter by the allowed statuses for the role
    let whereClause = { status: allowedStatuses };

    if (role === "Employee") {
      // Employee only sees own submissions
      whereClause.employee_id = empId;
    } else if (role === "Supervisor") {
      // Supervisors should see pending items for their department
      // and always see submissions they personally created (supervisor_id)
      whereClause = {
        [Op.or]: [
          { status: allowedStatuses, ["$employee.department_id$"]: deptId },
          { supervisor_id: empId },
        ],
      };
    } else {
      // Other roles: scope to department
      whereClause["$employee.department_id$"] = deptId;
    }

    // Fetch the submissions that meet the status and department criteria
    const submissions = await CLSubmission.findAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: "employee",
          include: [
            { model: Position, as: "userPosition" },
            { model: Department, as: "userDepartment" }
          ]
        },
        {
          model: CompetencyLeveling,
          as: "competencies",
          attributes: ["id", "competency_id", "level", "weight", "final_score", "justification", "comments", "attachment", "status"],
          include: [
            {
              model: Competency,
              as: "competency",
              attributes: ["id", "name"],
              where: { department_id: deptId }
            }
          ]
        }
      ],
      order: [["updated_at", "DESC"]]
    });

    // Map submissions to ensure proper format
    const formattedSubmissions = submissions.map((s) => flattenCL(s));

    return res.json(formattedSubmissions);

  } catch (err) {
    console.error("Error fetching CLs:", err);
    return res.status(500).json({ error: "Failed to fetch CLs", details: err.message });
  }
}






async function getCLById(req, res) {
  try {
    const cl = await CompetencyLeveling.findByPk(req.params.id, { 
      include: [
        { model: User, as: "employee", attributes: ["id", "name", "email", "department_id", "position_id"] },
        { model: Competency, as: "competency", attributes: ["id", "name"] }
      ]
    });
    if (!cl) return res.status(404).json({ error: "CL not found" });
    if (req.user.role === "Employee" && cl.employee_id !== req.user.id) return res.status(403).json({ error: "Access denied" });
    return res.json(flattenCL(cl));
  } catch (err) {
    console.error("Error in getCLById:", err);
    return res.status(500).json({ error: "Error fetching CL details", details: err.message });
  }
}

// ---------------------------
// Delete CL
// Supervisors: allowed to delete CL records (department-independent)
// HR: allowed to delete CL records
// Supervisors/HR cannot delete locked/finalized CLs
// Fallback: the supervisor who created the CL may also delete it
// ---------------------------
async function deleteCL(req, res) {
  try {
    const cl = await CompetencyLeveling.findByPk(req.params.id, {
      include: [
        { model: User, as: "employee", attributes: ["id", "department_id"] },
      ],
    });
    if (!cl) return res.status(404).json({ error: "CL not found." });

    if (cl.locked) return res.status(400).json({ error: "Cannot delete a locked/finalized CL." });

    const role = req.user.role;

    // HR can delete any non-locked CL
    if (role === "HR") {
      await cl.destroy();
      return res.json({ message: "CL deleted successfully." });
    }

    // Supervisors: allow deletion when either:
    // - they created the CL (supervisor_id === req.user.id)
    // - OR the CL's employee belongs to the same department as the supervisor
    if (role === "Supervisor") {
      const empDept = cl.employee?.department_id ?? null;
      if (cl.supervisor_id === req.user.id || (empDept && empDept === req.user.department_id)) {
        await cl.destroy();
        return res.json({ message: "CL deleted successfully." });
      }
    }

    // Fallback: allow the original supervisor who created the CL (covers other roles)
    if (cl.supervisor_id === req.user.id) {
      await cl.destroy();
      return res.json({ message: "CL deleted successfully." });
    }

    return res.status(403).json({ error: "You do not have permission to delete this CL." });
  } catch (err) {
    console.error("Error deleting CL:", err);
    return res.status(500).json({ error: "Failed to delete CL", details: err.message });
  }
}

// ---------------------------
// Exports (names preserved)
// ---------------------------
module.exports = {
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
  deleteCL,
  resubmitCL,
  flattenCL
};
