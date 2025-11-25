const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const User = require("./user.model");
const Competency = require("./competency.model");
const CompetencyWorkflowStep = require("./competencyWorkflowStep.model");
const CLSubmission = require("./clSubmission.model");

const CompetencyLeveling = sequelize.define(
  "CompetencyLeveling",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    employee_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "CASCADE",
    },
    supervisor_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "CASCADE",
    },
    competency_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "competencies", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "CASCADE",
    },
    level: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM(
        "Supervisor_Review",
        "AM_Review",
        "Manager_Review",
        "Employee_Review",
        "HR_Review",
        "Supervisor_Revision",
        "Approved",
        "Rejected",
        "Locked"
      ),
      defaultValue: "Supervisor_Review",
    },
    final_score: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    submission_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "cl_submissions", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "SET NULL",
    },
  },
  {
    tableName: "competency_leveling",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

// Associations
CompetencyLeveling.belongsTo(CLSubmission, { as: "submission", foreignKey: "submission_id" });
CLSubmission.hasMany(CompetencyLeveling, { as: "competencies", foreignKey: "submission_id" });

CompetencyLeveling.belongsTo(User, { as: "levelingEmployee", foreignKey: "employee_id" });
CompetencyLeveling.belongsTo(User, { as: "levelingSupervisor", foreignKey: "supervisor_id" });
CompetencyLeveling.belongsTo(Competency, { as: "competency", foreignKey: "competency_id" });

module.exports = CompetencyLeveling;
