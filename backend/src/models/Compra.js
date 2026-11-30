const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Compra = sequelize.define('Compra', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  proveedor_id: { type: DataTypes.INTEGER, allowNull: false },
  numero_documento: { type: DataTypes.STRING(50), allowNull: false }, 
  fecha_compra: { type: DataTypes.DATEONLY, allowNull: false },
  condicion: { type: DataTypes.ENUM('contado', 'credito'), allowNull: false },
  aplica_iva: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  subtotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false },  
  iva_monto: { type: DataTypes.DECIMAL(12, 2), allowNull: false },  
  total: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  estado: { type: DataTypes.ENUM('registrada', 'anulada'), allowNull: false, defaultValue: 'registrada' },
  observaciones: { type: DataTypes.TEXT, allowNull: true },
}, {
  tableName: 'compras',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = Compra;