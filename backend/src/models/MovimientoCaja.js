const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// Entradas y salidas de EFECTIVO que no son ventas (retiros, gastos menores, refuerzos).
const MovimientoCaja = sequelize.define('MovimientoCaja', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  turno_id: { type: DataTypes.INTEGER, allowNull: false },
  tipo: { type: DataTypes.ENUM('ingreso', 'egreso'), allowNull: false },
  concepto: { type: DataTypes.STRING(200), allowNull: false },
  monto: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
}, {
  tableName: 'movimientos_caja',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

module.exports = MovimientoCaja;