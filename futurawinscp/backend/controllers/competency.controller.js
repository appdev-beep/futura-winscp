const Competency = require("../models/competency.model");
const Notification = require("../models/notification.model");
const CompetencyLeveling = require("../models/competencyLeveling.model");
const User = require("../models/user.model");

// Helper: Get any HR user
async function getHRUser() {
  return await User.findOne({ where: { role: "HR" } });
}

// ✅ Create new competency (HR only)
exports.createCompetency = async (req, res) => {
  try {
    if (req.user.role !== "HR") {
      return res.status(403).json({ error: "Only HR can create competencies" });
    }

    const { name, description, weight } = req.body;

    if (!name || weight === undefined)
      return res.status(400).json({ error: "Name and weight are required" });

    if (isNaN(weight) || weight <= 0)
      return res.status(400).json({ error: "Weight must be a positive number" });

    const competency = await Competency.create({ name, description, weight });

    // ✅ Send notification to all HR (optional)
    await Notification.create({
      recipientId: req.user.id,
      senderId: req.user.id,
      message: `Competency "${name}" was created.`,
      module: "CL"
    });

    res.status(201).json({
      message: "Competency created successfully",
      competency,
    });
  } catch (err) {
    res.status(500).json({
      error: "Error creating competency",
      details: err.message,
    });
  }
};

// ✅ Get a specific competency
exports.getCompetencyById = async (req, res) => {
  try {
    const competency = await Competency.findByPk(req.params.id);
    if (!competency)
      return res.status(404).json({ error: "Competency not found" });

    res.json(competency);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ✅ Get all competencies
exports.getAllCompetencies = async (req, res) => {
  try {
    const competencies = await Competency.findAll({
      order: [["createdAt", "DESC"]],
    });

    res.json(competencies);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ✅ Update competency with validation and notification
exports.updateCompetency = async (req, res) => {
  try {
    if (req.user.role !== "HR")
      return res.status(403).json({ error: "Only HR can update competencies" });

    const competency = await Competency.findByPk(req.params.id);
    if (!competency)
      return res.status(404).json({ error: "Competency not found" });

    const { name, description, weight } = req.body;

    if (weight !== undefined && (isNaN(weight) || weight <= 0)) {
      return res.status(400).json({ error: "Weight must be positive" });
    }

    await competency.update({ name, description, weight });

    await Notification.create({
      recipientId: req.user.id,
      senderId: req.user.id,
      message: `Competency "${competency.name}" was updated.`,
      module: "CL"
    });

    res.json({ message: "Updated successfully", competency });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ✅ Prevent delete if competency is in use
exports.deleteCompetency = async (req, res) => {
  try {
    if (req.user.role !== "HR")
      return res.status(403).json({ error: "Only HR can delete competencies" });

    const competency = await Competency.findByPk(req.params.id);
    if (!competency)
      return res.status(404).json({ error: "Competency not found" });

    const inUse = await CompetencyLeveling.findOne({
      where: { competency_id: competency.id },
    });

    if (inUse) {
      return res.status(400).json({
        error: "Competency is in use in at least one CL record — cannot delete.",
      });
    }

    await competency.destroy();

    await Notification.create({
      recipientId: req.user.id,
      senderId: req.user.id,
      message: `Competency "${competency.name}" was deleted.`,
      module: "CL"
    });

    res.json({ message: "Competency deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getCompetenciesByDepartment = async (req, res) => {
  try {
    const { id } = req.params; // department id

    const competencies = await Competency.findAll({
      include: [
        {
          model: require("../models/position.model"),
          as: "positions",
          where: { department_id: id },
          attributes: [],
          through: { attributes: [] },
        },
      ],
      order: [["name", "ASC"]],
      distinct: true,
    });

    if (!competencies || competencies.length === 0) {
      return res
        .status(404)
        .json({ message: "No competencies found for this department" });
    }

    res.json(competencies);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to load competencies by department" });
  }
};
