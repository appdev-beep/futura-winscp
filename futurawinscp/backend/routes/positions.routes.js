const express = require('express');
const router = express.Router();
const { list, listByDepartment, getCompetenciesByPosition } = require('../controllers/position.controller');

console.log("Positions router loaded");

// GET /api/positions
router.get('/', list);

// GET /api/positions/by-department/:departmentId
router.get('/by-department/:departmentId', listByDepartment);

// NEW: GET /api/positions/:id/competencies
router.get('/:id/competencies', getCompetenciesByPosition);

module.exports = router;
