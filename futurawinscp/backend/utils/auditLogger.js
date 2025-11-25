const db = require("../config/db");

async function logAction(user, action, target_table, target_id, remarks = null) {
  try {
    await db.execute(
      `INSERT INTO audit_logs (user_id, role, action, target_table, target_id, remarks)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [user.id, user.role, action, target_table, target_id, remarks]
    );
  } catch (err) {
    console.error("Failed to log audit action:", err.message);
  }
}

module.exports = { logAction };
