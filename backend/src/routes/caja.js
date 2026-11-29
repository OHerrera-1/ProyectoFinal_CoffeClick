const express = require('express');
const router = express.Router();
const {
  abrirTurno, obtenerTurnoAbierto, obtenerTurnos, obtenerTurno,
  registrarMovimiento, registrarPagos, cerrarTurno,
} = require('../controllers/cajaController');

router.post('/turnos/abrir', abrirTurno);
router.get('/turnos/abierto', obtenerTurnoAbierto);   // antes de /turnos/:id
router.get('/turnos', obtenerTurnos);
router.get('/turnos/:id', obtenerTurno);
router.post('/turnos/:id/movimientos', registrarMovimiento);
router.post('/turnos/:id/cerrar', cerrarTurno);

router.post('/pagos', registrarPagos);

module.exports = router;