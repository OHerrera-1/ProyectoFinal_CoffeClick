const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const CuentaPorPagar = sequelize.define('CuentaPorPagar', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  compra_id: { type: DataTypes.INTEGER, allowNull: false },
  proveedor_id: { type: DataTypes.INTEGER, allowNull: false },
  monto_total: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  saldo: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  fecha_emision: { type: DataTypes.DATEONLY, allowNull: false },
  fecha_vencimiento: { type: DataTypes.DATEONLY, allowNull: false },
  estado: {
    type: DataTypes.ENUM('pendiente', 'parcial', 'pagada', 'anulada'),
    allowNull: false,
    defaultValue: 'pendiente',
  },
}, {
  tableName: 'cuentas_por_pagar',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = CuentaPorPagar;