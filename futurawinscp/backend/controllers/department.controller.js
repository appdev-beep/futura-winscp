const Department = require("../models/department.model");

exports.getAllDepartments = async (req, res) => {
  try {
    const departments = await Department.findAll({
      attributes: ["id", "name", "description", "has_am"],
      order: [["name", "ASC"]],
    });
    res.json(departments);
  } catch (error) {
    res.status(500).json({ error: "Error fetching departments", details: error.message });
  }
};

exports.getDepartmentById = async (req, res) => {
  try {
    const dept = await Department.findByPk(req.params.id);
    if (!dept) return res.status(404).json({ error: "Department not found" });

    res.json(dept);
  } catch (error) {
    res.status(500).json({ error: "Error fetching department", details: error.message });
  }
};

exports.createDepartment = async (req, res) => {
  try {
    const { name, description, has_am } = req.body;
    if (!name) return res.status(400).json({ error: "Name is required" });

    const dept = await Department.create({ name, description, has_am });
    res.status(201).json({ message: "Department created successfully", department: dept });
  } catch (error) {
    res.status(500).json({ error: "Error creating department", details: error.message });
  }
};

exports.updateDepartment = async (req, res) => {
  try {
    const dept = await Department.findByPk(req.params.id);
    if (!dept) return res.status(404).json({ error: "Department not found" });

    const { name, description, has_am } = req.body;
    await dept.update({ name, description, has_am });

    res.json({ message: "Department updated", department: dept });
  } catch (error) {
    res.status(500).json({ error: "Error updating department", details: error.message });
  }
};

exports.deleteDepartment = async (req, res) => {
  try {
    const dept = await Department.findByPk(req.params.id);
    if (!dept) return res.status(404).json({ error: "Department not found" });

    await dept.destroy();
    res.json({ message: "Department deleted" });
  } catch (error) {
    res.status(500).json({ error: "Error deleting department", details: error.message });
  }
};
