const Cliente = require('./Cliente');
const Producto = require('./Producto');
const Insumo = require('./Insumo');
const Receta = require('./Receta');
const Factura = require('./Factura');
const DetalleFactura = require('./DetalleFactura');
const Empleado = require('./Empleado');
const Planilla = require('./Planilla');
const DetallePlanilla = require('./DetallePlanilla');
const Turno = require('./Turno');
const PagoFactura = require('./PagoFactura');
const MovimientoCaja = require('./MovimientoCaja');
const Proveedor = require('./Proveedor');
const Compra = require('./Compra');
const DetalleCompra = require('./DetalleCompra');
const CuentaPorPagar = require('./CuentaPorPagar');
const PagoProveedor = require('./PagoProveedor');
const Usuario = require('./Usuario');
const Bitacora = require('./Bitacora');
const AjusteInventario = require('./AjusteInventario');

Factura.belongsTo(Cliente, { foreignKey: 'cliente_id', as: 'cliente' });
Cliente.hasMany(Factura, { foreignKey: 'cliente_id', as: 'facturas' });

Factura.hasMany(DetalleFactura, { foreignKey: 'factura_id', as: 'detalles' });
DetalleFactura.belongsTo(Factura, { foreignKey: 'factura_id', as: 'factura' });

DetalleFactura.belongsTo(Producto, { foreignKey: 'producto_id', as: 'producto' });
Producto.hasMany(DetalleFactura, { foreignKey: 'producto_id', as: 'detalles_facturas' });

Producto.hasMany(Receta, { foreignKey: 'producto_id', as: 'receta' });
Receta.belongsTo(Producto, { foreignKey: 'producto_id', as: 'producto' });

Receta.belongsTo(Insumo, { foreignKey: 'insumo_id', as: 'insumo' });
Insumo.hasMany(Receta, { foreignKey: 'insumo_id', as: 'recetas' });

Planilla.hasMany(DetallePlanilla, { foreignKey: 'planilla_id', as: 'detalles' });
DetallePlanilla.belongsTo(Planilla, { foreignKey: 'planilla_id', as: 'planilla' });

Empleado.hasMany(DetallePlanilla, { foreignKey: 'empleado_id', as: 'boletas' });
DetallePlanilla.belongsTo(Empleado, { foreignKey: 'empleado_id', as: 'empleado' });

Turno.hasMany(PagoFactura, { foreignKey: 'turno_id', as: 'pagos' });
PagoFactura.belongsTo(Turno, { foreignKey: 'turno_id', as: 'turno' });

Factura.hasMany(PagoFactura, { foreignKey: 'factura_id', as: 'pagos' });
PagoFactura.belongsTo(Factura, { foreignKey: 'factura_id', as: 'factura' });

Turno.hasMany(MovimientoCaja, { foreignKey: 'turno_id', as: 'movimientos' });
MovimientoCaja.belongsTo(Turno, { foreignKey: 'turno_id', as: 'turno' });

Proveedor.hasMany(Compra, { foreignKey: 'proveedor_id', as: 'compras' });
Compra.belongsTo(Proveedor, { foreignKey: 'proveedor_id', as: 'proveedor' });

Compra.hasMany(DetalleCompra, { foreignKey: 'compra_id', as: 'detalles' });
DetalleCompra.belongsTo(Compra, { foreignKey: 'compra_id', as: 'compra' });

DetalleCompra.belongsTo(Insumo, { foreignKey: 'insumo_id', as: 'insumo' });
Insumo.hasMany(DetalleCompra, { foreignKey: 'insumo_id', as: 'detalles_compras' });

Compra.hasOne(CuentaPorPagar, { foreignKey: 'compra_id', as: 'cuenta' });
CuentaPorPagar.belongsTo(Compra, { foreignKey: 'compra_id', as: 'compra' });

Proveedor.hasMany(CuentaPorPagar, { foreignKey: 'proveedor_id', as: 'cuentas_por_pagar' });
CuentaPorPagar.belongsTo(Proveedor, { foreignKey: 'proveedor_id', as: 'proveedor' });

CuentaPorPagar.hasMany(PagoProveedor, { foreignKey: 'cuenta_id', as: 'pagos' });
PagoProveedor.belongsTo(CuentaPorPagar, { foreignKey: 'cuenta_id', as: 'cuenta' });

// Compras de productos de reventa
DetalleCompra.belongsTo(Producto, { foreignKey: 'producto_id', as: 'producto' });

// Usuarios del sistema ligados a un empleado
Usuario.belongsTo(Empleado, { foreignKey: 'empleado_id', as: 'empleado' });
Empleado.hasOne(Usuario, { foreignKey: 'empleado_id', as: 'usuario' });

module.exports = {
  Cliente,
  Producto,
  Insumo,
  Receta,
  Factura,
  DetalleFactura,
  Empleado,
  Planilla,
  DetallePlanilla,
  Turno,
  PagoFactura,
  MovimientoCaja,
  Proveedor,
  Compra,
  DetalleCompra,
  CuentaPorPagar,
  PagoProveedor,
  Usuario,
  Bitacora,
  AjusteInventario,
};