const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// Registro de auditoría: quién hizo qué y cuándo. Solo se inserta, nunca se edita.
const Bitacora = sequelize.define('Bitacora', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  fecha: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  usuario_id: { type: DataTypes.INTEGER, allowNull: true },
  usuario_nombre: { type: DataTypes.STRING(150), allowNull: true },
  accion: { type: DataTypes.STRING(60), allowNull: false },
  entidad: { type: DataTypes.STRING(40), allowNull: true },
  entidad_id: { type: DataTypes.INTEGER, allowNull: true },
  detalle: { type: DataTypes.JSON, allowNull: true },
  nivel: { type: DataTypes.ENUM('info', 'alerta'), allowNull: false, defaultValue: 'info' },
}, {
  tableName: 'bitacora',
  timestamps: false,
});

module.exports = Bitacora;