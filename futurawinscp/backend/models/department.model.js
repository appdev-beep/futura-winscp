const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");
// Associations are defined centrally in models/index.js to avoid circular requires

const Department = sequelize.define(
  "Department",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    description: { type: DataTypes.TEXT },
    has_am: { type: DataTypes.BOOLEAN, defaultValue: false },
  },
  {
    tableName: "departments",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);


module.exports = Department;
