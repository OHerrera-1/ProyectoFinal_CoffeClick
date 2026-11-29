const express = require('express');
const router = express.Router();
const {
  obtenerProveedores, obtenerProveedor, crearProveedor, actualizarProveedor, eliminarProveedor,
} = require('../controllers/proveedoresController');
const {
  registrarCompra, obtenerCompras, obtenerCompra, anularCompra,
  obtenerCuentasPorPagar, resumenCuentasPorPagar, registrarPagoProveedor, reporteCostos,
} = require('../controllers/comprasController');

// Proveedores
router.get('/proveedores', obtenerProveedores);
router.get('/proveedores/:id', obtenerProveedor);
router.post('/proveedores', crearProveedor);
router.put('/proveedores/:id', actualizarProveedor);
router.delete('/proveedores/:id', eliminarProveedor);

// Cuentas por pagar (van ANTES de /:id para que no choquen)
router.get('/cuentas-por-pagar/resumen', resumenCuentasPorPagar);
router.get('/cuentas-por-pagar', obtenerCuentasPorPagar);
router.post('/cuentas-por-pagar/:id/pagos', registrarPagoProveedor);

// Reportes
router.get('/reporte/costos', reporteCostos);

// Compras
router.get('/', obtenerCompras);
router.post('/', registrarCompra);
router.get('/:id', obtenerCompra);
router.patch('/:id/anular', anularCompra);

module.exports = router;
