const sequelize = require("./config/db");
const User = require("./models/user.model");
const Position = require("./models/position.model");
const Department = require("./models/department.model");

async function createAdmin() {
  try {
    await sequelize.authenticate();
    console.log("✅ Database connected.");

    // Ensure default Department exists FIRST (since Position needs it)
    let department = await Department.findOne({ where: { id: 1 } });
    if (!department) {
      department = await Department.create({
        id: 1,
        name: "Administration",
        description: "Default admin department",
        has_am: false,
      });
      console.log("✅ Default department created:", department.toJSON());
    }

    // Ensure default Position exists (linked to department_id)
    let position = await Position.findOne({ where: { id: 1 } });
    if (!position) {
      position = await Position.create({
        id: 1,
        title: "Administrator",
        description: "Default admin position",
        department_id: department.id,
      });
      console.log("✅ Default position created:", position.toJSON());
    }

    // Hardcoded admin data
    const adminEmail = "admin@futura.com";
    const adminName = "System Admin";
    const adminPassword = "admin123"; // Password will be hashed by model

    // Delete existing admin if one already exists
    const existingAdmin = await User.findOne({ where: { email: adminEmail } });
    if (existingAdmin) {
      await existingAdmin.destroy();
      console.log("🗑️ Existing admin deleted:", existingAdmin.toJSON());
    }

    // Create the Admin user
    const admin = await User.create({
      employee_id: "ADMIN001",
      name: adminName,
      email: adminEmail,
      position_id: position.id,
      department_id: department.id,
      role: "Admin",
      password: adminPassword,
    });

    console.log("✅ Admin user created successfully:");
    console.log(admin.toJSON());
    process.exit(0);
  } catch (error) {
    console.error("❌ Error creating admin:", error);
    process.exit(1);
  }
}

createAdmin();
