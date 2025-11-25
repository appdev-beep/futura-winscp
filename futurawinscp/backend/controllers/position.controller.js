const { Position, Competency } = require('../models');
const PositionCompetency = require('../models/positionCompetency.model');

// ---------------------------
// GET /positions - list all positions
// ---------------------------
async function list(req, res) {
  try {
    const positions = await Position.findAll({
      where: { is_active: true },
      attributes: ['id', 'title', 'department_id'],
    });
    res.json(positions);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: 'Failed to fetch positions',
      details: err.message,
    });
  }
}

// ---------------------------
// GET /positions/by-department/:departmentId
// ---------------------------
async function listByDepartment(req, res) {
  try {
    const departmentId = Number(req.params.departmentId);
    if (!departmentId)
      return res.status(400).json({ error: 'Invalid department ID' });

    const positions = await Position.findAll({
      where: { department_id: departmentId, is_active: true },
      attributes: ['id', 'title', 'department_id'],
    });

    res.json(positions);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: 'Failed to fetch positions for department',
      details: err.message,
    });
  }
}

// ---------------------------
// GET /positions/:id/competencies
// ---------------------------
async function getCompetenciesByPosition(req, res) {
  try {
    const positionId = Number(req.params.id);
    if (!positionId) return res.status(400).json({ error: 'Invalid position ID' });

    const positionCompetencies = await PositionCompetency.findAll({
      where: { position_id: positionId },
    });

    console.log('PositionCompetencies:', positionCompetencies);

    const competencyIds = positionCompetencies.map(pc => pc.competency_id).filter(Boolean);

    // Fetch competency records directly via a safe raw query to avoid circular
    // model/association initialization issues that can cause incorrect model
    // resolution at runtime (see earlier aliasing/circular require problems).
    const competencies = competencyIds.length
      ? await (async () => {
          const sequelize = require('../config/db');
          const { QueryTypes } = require('sequelize');
          const rows = await sequelize.query(
            'SELECT id, name, description FROM competencies WHERE id IN (:ids)',
            { replacements: { ids: competencyIds }, type: QueryTypes.SELECT }
          );
          return rows;
        })()
      : [];

    const compById = competencies.reduce((acc, c) => ({ ...acc, [c.id]: c }), {});

    const result = positionCompetencies.map(pc => ({
      competency: compById[pc.competency_id] || null,
      competencyId: pc.competency_id,
      required_level: pc.required_level ?? 1,
      weight: pc.weight ?? 0,
      max_level_increment: pc.max_level_increment ?? 1,
    }));

    res.json(result);
  } catch (err) {
    console.error('getCompetenciesByPosition error:', err);
    res.status(500).json({ error: 'Failed to fetch position competencies', details: err.message });
  }
}

module.exports = {
  list,
  listByDepartment,
  getCompetenciesByPosition,
};
