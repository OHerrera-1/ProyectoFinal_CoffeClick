const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Proveedor = sequelize.define('Proveedor', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  nombre: { type: DataTypes.STRING(150), allowNull: false },
  nit: { type: DataTypes.STRING(20), allowNull: true },
  nrc: { type: DataTypes.STRING(20), allowNull: true },
  telefono: { type: DataTypes.STRING(20), allowNull: true },
  email: { type: DataTypes.STRING(100), allowNull: true },
  direccion: { type: DataTypes.STRING(250), allowNull: true },
  dias_credito: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 30 },
  es_activo: { type: DataTypes.BOOLEAN, defaultValue: true },
}, {
  tableName: 'proveedores',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = Proveedor;