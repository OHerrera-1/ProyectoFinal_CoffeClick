const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const PagoProveedor = sequelize.define('PagoProveedor', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  cuenta_id: { type: DataTypes.INTEGER, allowNull: false },
  monto: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  metodo: {
    type: DataTypes.ENUM('efectivo', 'transferencia', 'cheque', 'tarjeta'),
    allowNull: false,
  },
  referencia: { type: DataTypes.STRING(100), allowNull: true },
  fecha_pago: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, {
  tableName: 'pagos_proveedores',
  timestamps: false,
});

module.exports = PagoProveedor;