// utils/workflow.js
const User = require("../models/user.model");

async function hasAssistantManager(department) {
  const am = await User.findOne({
    where: { 
      department, 
      role: "Assistant Manager",
      isActive: true
    }
  });
  return !!am; // returns true if found
}

module.exports = { hasAssistantManager };
