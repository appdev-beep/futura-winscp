const sequelize = require("../config/db");

// Import models
const User = require("./user.model");
const Department = require("./department.model");
const Position = require("./position.model");
const Competency = require("./competency.model");
const CompetencyLeveling = require("./competencyLeveling.model");
const CompetencyWorkflowStep = require("./competencyWorkflowStep.model");
const CLSubmission = require("./clSubmission.model");
const IDP = require("./idp.model");
const Notification = require("./notification.model");
const AuditLog = require("./auditLog.model");
const PositionCompetency = require("./positionCompetency.model");

// ============================================================
// Guard: prevent association conflicts from double initialization
// ============================================================
if (!global._associationsCreated) {
  console.log("✅ Initializing associations...");
  global._associationsCreated = true;

  // Department ↔ Position
  Department.hasMany(Position, { as: "positions", foreignKey: "department_id" });
  Position.belongsTo(Department, { as: "department", foreignKey: "department_id" });

  // Department ↔ User
  Department.hasMany(User, { as: "users", foreignKey: "department_id" });
  User.belongsTo(Department, { as: "userDepartment", foreignKey: "department_id" });

  // Position ↔ User
  Position.hasMany(User, { as: "positionUsers", foreignKey: "position_id" });
  User.belongsTo(Position, { as: "userPosition", foreignKey: "position_id" });

  // CompetencyLeveling ↔ CompetencyWorkflowStep
  CompetencyLeveling.hasMany(CompetencyWorkflowStep, { as: "workflowSteps", foreignKey: "leveling_id" });
  CompetencyWorkflowStep.belongsTo(CompetencyLeveling, { as: "workflowParent", foreignKey: "leveling_id" });

  // NOTE: CompetencyLeveling associations (CLSubmission, User, Competency) are already defined in competencyLeveling.model.js

  // CLSubmission ↔ User (keep original aliases for backward compatibility)
  CLSubmission.belongsTo(User, { as: "employee", foreignKey: "employee_id" });
  CLSubmission.belongsTo(User, { as: "supervisor", foreignKey: "supervisor_id" });
  User.hasMany(CLSubmission, { as: "employeeSubmissions", foreignKey: "employee_id" });
  User.hasMany(CLSubmission, { as: "supervisedSubmissions", foreignKey: "supervisor_id" });

  // IDP ↔ User
  IDP.belongsTo(User, { as: "employeeIDP", foreignKey: "employeeId" });
  User.hasMany(IDP, { as: "idps", foreignKey: "employeeId" });

  // Notification ↔ User
  Notification.belongsTo(User, { as: "recipientUser", foreignKey: "recipientId" });
  Notification.belongsTo(User, { as: "senderUser", foreignKey: "senderId" });
  User.hasMany(Notification, { as: "receivedNotifications", foreignKey: "recipientId" });
  User.hasMany(Notification, { as: "sentNotifications", foreignKey: "senderId" });

  // AuditLog ↔ User
  AuditLog.belongsTo(User, { as: "userInfo", foreignKey: "user_id" });
  User.hasMany(AuditLog, { as: "auditLogs", foreignKey: "user_id" });
} else {
  console.log("⚠️ Associations already created globally, skipping...");
}

module.exports = {
  sequelize,
  User,
  Department,
  Position,
  Competency,
  CompetencyLeveling,
  CompetencyWorkflowStep,
  CLSubmission,
  PositionCompetency,
  IDP,
  Notification,
  AuditLog,
};
