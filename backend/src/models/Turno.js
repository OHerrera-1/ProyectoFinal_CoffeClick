const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// Turno de caja: Se abre con un fondo inicial.
const Turno = sequelize.define('Turno', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  cajero_id: { type: DataTypes.INTEGER, allowNull: false },
  cajero_nombre: { type: DataTypes.STRING(150), allowNull: true },
  fecha_apertura: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  fecha_cierre: { type: DataTypes.DATE, allowNull: true },
  monto_apertura: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
  estado: { type: DataTypes.ENUM('abierto', 'cerrado'), allowNull: false, defaultValue: 'abierto' },
  // Se llena al cerrar: esperado, contado, diferencia por método de pago
  cuadre: { type: DataTypes.JSON, allowNull: true },
  estado_cuadre: { type: DataTypes.ENUM('cuadrado', 'con_diferencia'), allowNull: true },
  observaciones: { type: DataTypes.TEXT, allowNull: true },
}, {
  tableName: 'turnos_caja',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = Turno;