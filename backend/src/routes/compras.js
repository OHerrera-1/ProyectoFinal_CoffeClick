const express = require('express');
const router = express.Router();
const {
  obtenerProveedores, obtenerProveedor, crearProveedor, actualizarProveedor, eliminarProveedor, reactivarProveedor,
} = require('../controllers/proveedoresController');
const {
  registrarCompra, obtenerCompras, obtenerCompra, anularCompra,
  obtenerCuentasPorPagar, resumenCuentasPorPagar, registrarPagoProveedor, reporteCostos,
} = require('../controllers/comprasController');
const { autorizar, ROLES } = require('../middlewares/auth');

const { ADMIN, PROPIETARIO } = ROLES;
const lectura = autorizar(ADMIN, PROPIETARIO);
const soloAdmin = autorizar(ADMIN);

// Proveedores
router.get('/proveedores', lectura, obtenerProveedores);
router.get('/proveedores/:id', lectura, obtenerProveedor);
router.post('/proveedores', soloAdmin, crearProveedor);
router.put('/proveedores/:id', soloAdmin, actualizarProveedor);
router.delete('/proveedores/:id', soloAdmin, eliminarProveedor);
router.patch('/proveedores/:id/reactivar', soloAdmin, reactivarProveedor);

// Cuentas por pagar (van ANTES de /:id para que no choquen)
router.get('/cuentas-por-pagar/resumen', lectura, resumenCuentasPorPagar);
router.get('/cuentas-por-pagar', lectura, obtenerCuentasPorPagar);
router.post('/cuentas-por-pagar/:id/pagos', soloAdmin, registrarPagoProveedor);

// Reportes
router.get('/reporte/costos', lectura, reporteCostos);

// Compras
router.get('/', lectura, obtenerCompras);
router.post('/', soloAdmin, registrarCompra);
router.get('/:id', lectura, obtenerCompra);
router.patch('/:id/anular', soloAdmin, anularCompra);

module.exports = router;