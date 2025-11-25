// backend/utils/notification.js
const Notification = require("../models/notification.model");
const User = require("../models/user.model");

/**
 * Create a new notification entry in MySQL
 */
async function createNotification({ senderId, recipientId, type, message, module }) {
  try {
    if (!recipientId) {
      console.warn("⚠️ Skipping notification: no recipientId specified");
      return;
    }

    // Match notification type with enum in MySQL
    const typeEnum =
      type === "approve" ? "Approval" :
      type === "return"  ? "Return"   :
      "Info";

    await Notification.create({
      senderId,
      recipientId,
      type: typeEnum,   // must be one of the ENUM values
      message,
      module,           // "CL" or "IDP"
      isRead: false,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    console.log(`🔔 Notification sent to user ${recipientId}: ${message}`);
  } catch (err) {
    console.error("❌ Error creating notification:", err.message);
  }
}

/**
 * Resolve next recipient by workflow status
 */
async function resolveNextRecipient({ module, statusTo, actorUser, employeeId }) {
  try {
    let targetRole = null;

    // ===== CL Flow =====
    if (module === "CL") {
      switch (statusTo) {
        case "AM_Review":
          targetRole = "Assistant Manager";
          break;
        case "Manager_Review":
          targetRole = "Manager";
          break;
        case "Employee_Review":
          targetRole = "Employee";
          break;
        case "HR_Review":
          targetRole = "HR";
          break;
        case "Returned":
          return actorUser.id; // send back to whoever acted before
        default:
          targetRole = null;
      }
    }

    // ===== IDP Flow =====
    else if (module === "IDP") {
      switch (statusTo) {
        case "AM_Review":
          targetRole = "Assistant Manager";
          break;
        case "Manager_Review":
          targetRole = "Manager";
          break;
        case "Employee_Review":
          targetRole = "Employee";
          break;
        case "HR_Review":
        case "HR_Final":
          targetRole = "HR";
          break;
        case "Supervisor_Final":
          targetRole = "Supervisor";
          break;
        case "Returned":
          return actorUser.id;
        default:
          targetRole = null;
      }
    }

    if (!targetRole) {
      console.warn(`⚠️ No matching next role for module=${module}, statusTo=${statusTo}`);
      return null;
    }

    // Find the next user by role
    const nextUser = await User.findOne({
      where: { role: targetRole },
      attributes: ["id"],
    });

    // If next role is Employee and we have employeeId, assign directly
    if (!nextUser && targetRole === "Employee" && employeeId) {
      return employeeId;
    }

    return nextUser ? nextUser.id : null;
  } catch (err) {
    console.error("❌ Error resolving next recipient:", err.message);
    return null;
  }
}

module.exports = { createNotification, resolveNextRecipient };
