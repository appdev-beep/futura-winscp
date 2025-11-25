const { Sequelize } = require("sequelize");

console.log("Loaded DB config: root / pass");

const sequelize = new Sequelize("futura", "root", "Root@1234", {
  host: "127.0.0.1",  // force TCP
  port: 3306,
  dialect: "mysql",
  logging: console.log,
});

sequelize
  .authenticate()
  .then(() => console.log("✅ Connected to MySQL"))
  .catch((err) => console.error("❌ MySQL connection error:", err));

module.exports = sequelize;
