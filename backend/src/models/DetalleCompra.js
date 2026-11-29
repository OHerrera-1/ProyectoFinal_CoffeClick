const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const DetalleCompra = sequelize.define('DetalleCompra', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  compra_id: { type: DataTypes.INTEGER, allowNull: false },
  insumo_id: { type: DataTypes.INTEGER, allowNull: false },
  nombre_insumo: { type: DataTypes.STRING(150), allowNull: false },
  cantidad: { type: DataTypes.DECIMAL(12, 3), allowNull: false },       
  costo_unitario: { type: DataTypes.DECIMAL(10, 4), allowNull: false }, 
  subtotal_linea: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
}, {
  tableName: 'detalle_compras',
  timestamps: false,
});

module.exports = DetalleCompra;