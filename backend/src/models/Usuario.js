const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// Usuario del sistema. La contraseña se guarda solo como hash (scrypt + sal).
const Usuario = sequelize.define('Usuario', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  nombre: { type: DataTypes.STRING(150), allowNull: false },
  email: { type: DataTypes.STRING(120), allowNull: false, unique: true },
  password_hash: { type: DataTypes.STRING(255), allowNull: false },
  // propietario: acceso a ganancias, evaluaciones y auditoría
  rol: { type: DataTypes.ENUM('administrador', 'cajero', 'barista', 'propietario'), allowNull: false },
  // Enlace con el empleado (los cajeros abren turnos a su nombre)
  empleado_id: { type: DataTypes.INTEGER, allowNull: true },
  es_activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  // Bloqueo por intentos fallidos
  intentos_fallidos: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  bloqueado_hasta: { type: DataTypes.DATE, allowNull: true },
  ultimo_acceso: { type: DataTypes.DATE, allowNull: true },
}, {
  tableName: 'usuarios',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  defaultScope: { attributes: { exclude: ['password_hash'] } },
  scopes: { conPassword: { attributes: { include: ['password_hash'] } } },
});

module.exports = Usuario;
