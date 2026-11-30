const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Producto = sequelize.define('Producto', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  nombre: {
    type: DataTypes.STRING(150),
    allowNull: false,
  },
  descripcion: {
    type: DataTypes.STRING(300),
    allowNull: true,
  },
  tipo: {
    type: DataTypes.ENUM('elaborado', 'reventa'),
    allowNull: false,
  },
  categoria: {
    type: DataTypes.STRING(80),
    allowNull: true,
  },
  precio_venta: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
  },
  stock_actual: {
    type: DataTypes.DECIMAL(12, 3),
    allowNull: true,
    defaultValue: null,
  },
  stock_minimo: {
    type: DataTypes.DECIMAL(12, 3),
    allowNull: true,
    defaultValue: null,
  },
  // Solo reventa: costo promedio ponderado de compra (los elaborados usan su receta)
  costo_unitario: {
    type: DataTypes.DECIMAL(10, 4),
    allowNull: true,
    defaultValue: null,
  },
  es_activo: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
}, {
  tableName: 'productos',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = Producto;