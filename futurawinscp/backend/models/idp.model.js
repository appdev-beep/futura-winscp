// FUTURA – Competency & IDP Management System
// Model: IDP (Individual Development Plan)
// Updated: 10/13/2025

// ...existing code...
const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");
const User = require("./user.model");
const Competency = require("./competency.model");

const IDP = sequelize.define(
  "IDP",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    // use camelCase attributes in JS, map to snake_case DB columns
    employeeId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "employee_id",
      references: {
        model: "users",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "CASCADE",
    },

    supervisorId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "supervisor_id",
      references: {
        model: "users",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "CASCADE",
    },

    competencyId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "competency_id",
      references: {
        model: "competencies",
        key: "id",
      },
      onUpdate: "CASCADE",
      onDelete: "CASCADE",
    },

    developmentActivity: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: "development_activity",
    },

    targetLevel: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "target_level",
    },

    type: {
      type: DataTypes.ENUM("Education", "Experience", "Exposure"),
      allowNull: false,
    },

    status: {
      type: DataTypes.ENUM(
        "Pending",
        "In Progress",
        "Completed",
        "Validated",
        "Rejected"
      ),
      allowNull: false,
      defaultValue: "Pending",
    },

    certificateUrl: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: "certificate_url",
    },

    score: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  },
  {
    tableName: "idp",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

// Associations are defined in models/index.js to avoid circular imports.
module.exports = IDP;
