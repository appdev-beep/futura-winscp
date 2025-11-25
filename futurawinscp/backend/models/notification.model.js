// backend/models/notification.model.js
const { DataTypes } = require("sequelize");
const sequelize = require("../config/db"); // adjust if your Sequelize config file path differs
const User = require("./user.model");

const Notification = sequelize.define(
  "Notification",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    recipientId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: User,
        key: "id",
      },
    },
    senderId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: User,
        key: "id",
      },
    },
    module: {
      type: DataTypes.ENUM("CL", "IDP"),
      allowNull: true,
      comment: "Used to filter notifications by module (Competency or IDP)",
    },
    message: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    isRead: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
  },
  {
    tableName: "notifications",
    timestamps: true, // adds createdAt and updatedAt
  }
);

// Associations are defined in models/index.js to avoid circular imports.
module.exports = Notification;
