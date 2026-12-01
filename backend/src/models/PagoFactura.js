const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// Con esto se puede pagar de diferentes formas.
const PagoFactura = sequelize.define('PagoFactura', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  factura_id: { type: DataTypes.INTEGER, allowNull: false },
  turno_id: { type: DataTypes.INTEGER, allowNull: false },
  metodo: {
    type: DataTypes.ENUM('efectivo', 'tarjeta', 'bitcoin', 'chivo_wallet'),
    allowNull: false,
  },
  monto: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  referencia: { type: DataTypes.STRING(100), allowNull: true }, // autorización o id de transacción
  // Nunca se guarda el número completo de la tarjeta, solo últimos 4 y marca
  tarjeta_marca: { type: DataTypes.STRING(30), allowNull: true },
  tarjeta_ultimos4: { type: DataTypes.STRING(4), allowNull: true },
  titular_dui: { type: DataTypes.STRING(10), allowNull: true },
}, {
  tableName: 'pagos_factura',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

module.exports = PagoFactura;