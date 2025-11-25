// // ==============================================
// // FUTURA BACKEND SERVER - Hardcoded Version
// // ==============================================

// require("./models"); // Load all models and associations

// const express = require("express");
// const path = require("path");
// const cors = require("cors");

// const { Sequelize } = require("sequelize");

// // ============================
// // Database connection
// // ============================
// const sequelize = new Sequelize("futura", "root", "Root@1234", {
//   host: "127.0.0.1", // or "10.10.1.243" if needed externally
//   dialect: "mysql",
//   logging: false,
//   pool: {
//     max: 10,
//     min: 2,
//     acquire: 30000,
//     idle: 10000,
//   },
// });

// // Test DB connection
// (async () => {
//   try {
//     await sequelize.authenticate();
//     console.log("✅ Connected to MySQL");
//   } catch (err) {
//     console.error("❌ Database connection failed:", err);
//     process.exit(1);
//   }
// })();

// // ============================
// // Express App Initialization
// // ============================
// const app = express();

// // ============================
// // Global Middleware
// // ============================
// app.use(
//   cors({
//     origin: "*", // allow all for testing
//     methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
//     allowedHeaders: ["Content-Type", "Authorization"],
//     credentials: true,
//   })
// );

// app.use(express.json({ limit: "10mb" }));
// app.use(express.urlencoded({ extended: true }));
// app.use(express.static(path.join(__dirname, "public")));

// // ============================
// // Route Registration
// // ============================
// const authRoutes = require("./routes/auth.routes");
// const competencyRoutes = require("./routes/competency.routes");
// const idpRoutes = require("./routes/idp.routes");
// const clRoutes = require("./routes/cl.routes");
// const notificationRoutes = require("./routes/notification.routes");
// const usersRoutes = require("./routes/users.routes");
// const positionsRoutes = require("./routes/positions.routes");
// const departmentRoutes = require("./routes/department.routes");

// app.use("/api/auth", authRoutes);
// app.use("/api/competency", competencyRoutes);
// app.use("/api/idp", idpRoutes);
// app.use("/api/cl", clRoutes);
// app.use("/api/notifications", notificationRoutes);
// app.use("/api/users", usersRoutes);
// app.use("/api/positions", positionsRoutes);
// app.use("/api/department", departmentRoutes);

// // ============================
// // Health Check
// // ============================
// app.get("/", (req, res) => {
//   res.status(200).json({
//     message: "FUTURA backend is running successfully",
//     environment: "development",
//     database: "futura",
//     redis: "not configured",
//   });
// });

// // ============================
// // 404 Handler
// // ============================
// app.use((req, res) => {
//   res.status(404).json({ error: "Route not found", path: req.originalUrl });
// });

// // ============================
// // Global Error Handler
// // ============================
// app.use((err, req, res, next) => {
//   console.error("Unhandled Error:", err.stack);
//   res.status(500).json({ error: "Internal Server Error", details: err.message });
// });

// // ============================
// // Server Startup
// // ============================
// const PORT = 3000;
// const HOST = "10.10.1.243"; // hardcoded

// app.listen(PORT, HOST, () => {
//   console.log(`Server running at http://${HOST}:${PORT}`);
// });

// module.exports = sequelize;


// ==============================================
// FUTURA BACKEND SERVER - Cleaned Version
// ==============================================

require("./models"); // Load all models and associations

const express = require("express");
const path = require("path");
const cors = require("cors");

const sequelize = require("./config/db"); // Use single DB instance

// ============================
// Route imports
// ============================
const authRoutes = require("./routes/auth.routes");
const competencyRoutes = require("./routes/competency.routes");
const idpRoutes = require("./routes/idp.routes");
const clRoutes = require("./routes/cl.routes");
const notificationRoutes = require("./routes/notification.routes");
const usersRoutes = require("./routes/users.routes");
const positionsRoutes = require("./routes/positions.routes");
const departmentRoutes = require("./routes/department.routes");

// ============================
// Express App Initialization
// ============================
const app = express();

// ============================
// Global Middleware
// ============================
app.use(
  cors({
    origin: "*", // allow all for testing
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

// ============================
// Route Registration
// ============================
app.use("/api/auth", authRoutes);
app.use("/api/competency", competencyRoutes);
app.use("/api/idp", idpRoutes);
app.use("/api/cl", clRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/positions", positionsRoutes);
app.use("/api/department", departmentRoutes);

// ============================
// Health Check
// ============================
app.get("/", (req, res) => {
  res.status(200).json({
    message: "FUTURA backend is running successfully",
    environment: "development",
    database: "futura",
    redis: "not configured",
  });
});

// ============================
// 404 Handler
// ============================
app.use((req, res) => {
  res.status(404).json({ error: "Route not found", path: req.originalUrl });
});

// ============================
// Global Error Handler
// ============================
app.use((err, req, res, next) => {
  console.error("Unhandled Error:", err.stack);
  res.status(500).json({ error: "Internal Server Error", details: err.message });
});

// ============================
// Server Startup
// ============================
const PORT = 3000;
const HOST = "10.10.1.243"; // hardcoded

(async () => {
  try {
    await sequelize.authenticate();
    console.log("✅ Database connected");

    app.listen(PORT, HOST, () => {
      console.log(`Server running at http://${HOST}:${PORT}`);
    });
  } catch (err) {
    console.error("❌ Database connection failed:", err);
    process.exit(1);
  }
})();
