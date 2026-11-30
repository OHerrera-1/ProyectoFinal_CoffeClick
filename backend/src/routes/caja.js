const express = require('express');
const router = express.Router();
const {
  abrirTurno, obtenerTurnoAbierto, obtenerTurnos, obtenerTurno,
  registrarMovimiento, cerrarTurno,
} = require('../controllers/cajaController');
const { autorizar, ROLES } = require('../middlewares/auth');

const { ADMIN, CAJERO, PROPIETARIO } = ROLES;

router.post('/turnos/abrir', autorizar(ADMIN, CAJERO), abrirTurno);
router.get('/turnos/abierto', autorizar(ADMIN, CAJERO), obtenerTurnoAbierto); // antes de /turnos/:id
router.get('/turnos', autorizar(ADMIN, CAJERO, PROPIETARIO), obtenerTurnos);
router.get('/turnos/:id', autorizar(ADMIN, CAJERO, PROPIETARIO), obtenerTurno);
router.post('/turnos/:id/movimientos', autorizar(ADMIN, CAJERO), registrarMovimiento);
router.post('/turnos/:id/cerrar', autorizar(ADMIN, CAJERO), cerrarTurno);

// Los cobros se registran junto con la factura (POST /api/facturacion), donde se validan
// referencias de tarjeta y billeteras. No hay un endpoint aparte para registrar pagos.

module.exports = router;