// backend/controllers/notification.controller.js
const Notification = require("../models/notification.model");
const User = require("../models/user.model");

/**
 * 🔹 Create a new notification
 * - Automatically adds sender ID
 * - Module type validated (CL | IDP)
 */
exports.createNotification = async (req, res) => {
  try {
    const { recipientId, message, module, type } = req.body;

    if (!recipientId || !message) {
      return res.status(400).json({ error: "recipientId and message are required" });
    }

    // Optional validation for workflow modules
    const validModules = ["CL", "IDP"];
    if (module && !validModules.includes(module)) {
      return res.status(400).json({ error: "Invalid module type" });
    }

    const notification = await Notification.create({
      recipientId,
      senderId: req.user.id,
      message,
      module: module || null,
      type: type || "ACTION_REQUIRED", // ACTION_REQUIRED | INFO | RETURNED
      isRead: false,
    });

    res.status(201).json({
      status: "success",
      message: "Notification sent successfully",
      notification
    });
  } catch (err) {
    console.error("Error creating notification:", err);
    res.status(500).json({ error: "Error creating notification", details: err.message });
  }
};

/**
 * 🔹 Get notifications for logged-in user
 * - Optional module filtering
 * - Includes sender details (name/email)
 * - Sorted newest first
 */
exports.getUserNotifications = async (req, res) => {
  try {
    const { module } = req.query;

    const where = { recipientId: req.user.id };
    if (module) where.module = module;

    const notifications = await Notification.findAll({
      where,
      include: [
        { model: User, as: "sender", attributes: ["id", "name", "email"] }
      ],
      order: [["createdAt", "DESC"]],
      limit: 200
    });

    res.json({ status: "success", notifications });
  } catch (err) {
    console.error("Error fetching notifications:", err);
    res.status(500).json({ error: "Error fetching notifications", details: err.message });
  }
};

/**
 * 🔹 Mark one notification as read
 */
exports.markAsRead = async (req, res) => {
  try {
    const updated = await Notification.update(
      { isRead: true },
      { where: { id: req.params.id, recipientId: req.user.id } }
    );

    if (!updated[0]) {
      return res.status(404).json({ error: "Notification not found" });
    }

    res.json({ status: "success", message: "Notification marked as read" });
  } catch (err) {
    console.error("Error marking notification as read:", err);
    res.status(500).json({ error: "Error marking as read", details: err.message });
  }
};

/**
 * 🔹 Mark all unread notifications as read
 */
exports.markAllAsRead = async (req, res) => {
  try {
    await Notification.update(
      { isRead: true },
      { where: { recipientId: req.user.id, isRead: false } }
    );

    res.json({ status: "success", message: "All notifications marked as read" });
  } catch (err) {
    console.error("Error marking all notifications as read:", err);
    res.status(500).json({ error: "Error marking all as read", details: err.message });
  }
};

/**
 * 🔹 Soft delete a notification (user-only)
 */
exports.deleteNotification = async (req, res) => {
  try {
    const deleted = await Notification.update(
      { isDeleted: true },
      { where: { id: req.params.id, recipientId: req.user.id } }
    );

    if (!deleted[0]) return res.status(404).json({ error: "Notification not found" });

    res.json({ status: "success", message: "Notification deleted" });
  } catch (err) {
    console.error("Error deleting notification:", err);
    res.status(500).json({ error: "Error deleting notification", details: err.message });
  }
};
