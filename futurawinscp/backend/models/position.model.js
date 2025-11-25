const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

// Define Position model
const Position = sequelize.define(
  "Position",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    title: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    department_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: "FK → departments.id",
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  },
  {
    tableName: "positions",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

// ============================
// Associations
// Defined here or centrally in models/index.js
// ============================
// Position belongsToMany Competency through position_competencies
// Make sure this matches your Competency model
Position.associate = (models) => {
  Position.belongsToMany(models.Competency, {
    through: "position_competencies",
    foreignKey: "position_id",
    otherKey: "competency_id",
    as: "competencies",
  });
};

module.exports = Position;
