const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const CompetencyWorkflowStep = sequelize.define(
  "CompetencyWorkflowStep",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    leveling_id: { type: DataTypes.INTEGER, allowNull: false },
    step_order: { type: DataTypes.INTEGER, allowNull: false },
    role: { type: DataTypes.STRING(50), allowNull: false },
    approver_id: { type: DataTypes.INTEGER, allowNull: true },
    status: {
      type: DataTypes.ENUM("Pending", "Approved", "Rejected"),
      defaultValue: "Pending",
    },
    created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  {
    tableName: "competency_workflow_steps",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

// Associations are defined centrally in models/index.js
module.exports = CompetencyWorkflowStep;
