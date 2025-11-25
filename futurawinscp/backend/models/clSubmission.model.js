const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");
const User = require("./user.model");

const CLSubmission = sequelize.define(
  "CLSubmission",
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

    total_score: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
    },

    remarks: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    status: {
      type: DataTypes.ENUM(
        "Pending",
        "AM_Review",
        "Manager_Review",
        "Employee_Review",
        "HR_Review",
        "Approved",
        "Rejected",
        "Locked"
      ),
      defaultValue: "Pending",
    },
  },
  {
    tableName: "cl_submissions",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

// ============================================================
// Associations
// NOTE: Associations are defined centrally in `models/index.js` to avoid
// duplicate alias issues. Do not define associations in this file.

module.exports = CLSubmission;
