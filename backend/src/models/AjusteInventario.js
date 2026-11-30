const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// Ajustes manuales de stock (mermas, conteos físicos). Se valoran al costo para el
// estado de resultados y quedan ligados al usuario que los hizo.
const AjusteInventario = sequelize.define('AjusteInventario', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  fecha: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  insumo_id: { type: DataTypes.INTEGER, allowNull: true },
  producto_id: { type: DataTypes.INTEGER, allowNull: true },
  nombre_item: { type: DataTypes.STRING(150), allowNull: false },
  tipo: { type: DataTypes.ENUM('entrada', 'salida', 'ajuste'), allowNull: false },
  stock_anterior: { type: DataTypes.DECIMAL(12, 3), allowNull: false },
  stock_nuevo: { type: DataTypes.DECIMAL(12, 3), allowNull: false },
  // Diferencia (negativa = pérdida) y su valor al costo unitario del momento
  diferencia: { type: DataTypes.DECIMAL(12, 3), allowNull: false },
  costo_unitario: { type: DataTypes.DECIMAL(10, 4), allowNull: false },
  valor: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  motivo: { type: DataTypes.STRING(200), allowNull: false },
  usuario_id: { type: DataTypes.INTEGER, allowNull: true },
}, {
  tableName: 'ajustes_inventario',
  timestamps: false,
});

module.exports = AjusteInventario;