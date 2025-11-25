const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');
const Position = require('./position.model');
const Competency = require('./competency.model');

const PositionCompetency = sequelize.define(
  'PositionCompetency',
  {
    position_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: Position, key: 'id' },
    },
    competency_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: Competency, key: 'id' },
    },
    required_level: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    weight: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 0,
    },
    max_level_increment: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
  },
  {
    tableName: 'position_competencies',
    timestamps: false,
  }
);

// Correct associations
PositionCompetency.belongsTo(Competency, {
  foreignKey: 'competency_id',
  as: 'competency',
});

PositionCompetency.belongsTo(Position, {
  foreignKey: 'position_id',
  as: 'position',
});

module.exports = PositionCompetency;
