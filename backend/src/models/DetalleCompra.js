const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const DetalleCompra = sequelize.define('DetalleCompra', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  compra_id: { type: DataTypes.INTEGER, allowNull: false },
  insumo_id: { type: DataTypes.INTEGER, allowNull: true },
  producto_id: { type: DataTypes.INTEGER, allowNull: true }, // productos de reventa
  nombre_insumo: { type: DataTypes.STRING(150), allowNull: false },
  cantidad: { type: DataTypes.DECIMAL(12, 3), allowNull: false },       // en la unidad de medida del insumo
  costo_unitario: { type: DataTypes.DECIMAL(10, 4), allowNull: false }, // SIN IVA, por unidad de medida
  subtotal_linea: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
}, {
  tableName: 'detalle_compras',
  timestamps: false,
});

module.exports = DetalleCompra;