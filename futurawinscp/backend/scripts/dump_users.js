#!/usr/bin/env node
// Simple script to print users (email and password hash) from the database
require('dotenv').config();
const sequelize = require('../config/db');
const User = require('../models/user.model');

async function dump() {
  try {
    await sequelize.authenticate();
    const users = await User.findAll({ attributes: ['id', 'email', 'password', 'employee_id', 'role'] });
    if (!users.length) {
      console.log('No users found');
      process.exit(0);
    }

    console.table(users.map(u => ({ id: u.id, email: u.email, password: u.password, employee_id: u.employee_id, role: u.role })));
    process.exit(0);
  } catch (err) {
    console.error('Error dumping users:', err);
    process.exit(1);
  }
}

dump();
