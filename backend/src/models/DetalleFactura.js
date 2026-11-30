const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const DetalleFactura = sequelize.define('DetalleFactura', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  factura_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  producto_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  nombre_producto: {
    type: DataTypes.STRING(150),
    allowNull: false,
  },
  cantidad: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  precio_unitario: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
  },
  subtotal_linea: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
  },
  // Costo unitario (receta o costo de reventa) congelado al vender: base del costo de ventas
  costo_unitario: {
    type: DataTypes.DECIMAL(10, 4),
    allowNull: false,
    defaultValue: 0,
  },
}, {
  tableName: 'detalle_facturas',
  timestamps: false,
});

module.exports = DetalleFactura;