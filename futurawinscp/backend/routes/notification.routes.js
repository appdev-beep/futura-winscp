const express = require("express");
const router = express.Router();

const {
  createNotification,
  getUserNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
} = require("../controllers/notification.controller");

// ✅ Adjust based on how your middleware is exported
const { ensureAuth } = require("../middleware/auth.middleware");

// 📨 Create a new notification
router.post("/", ensureAuth, createNotification);

// 📬 Get all notifications for logged-in user
router.get("/", ensureAuth, getUserNotifications);

// ✅ Mark single notification as read
router.patch("/:id/read", ensureAuth, markAsRead);

// ✅ Mark all notifications as read
router.patch("/read-all", ensureAuth, markAllAsRead);

// ❌ Delete notification
router.delete("/:id", ensureAuth, deleteNotification);

module.exports = router;
