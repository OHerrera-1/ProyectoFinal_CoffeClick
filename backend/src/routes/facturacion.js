const express = require('express');
const router = express.Router();
const {
  crearFactura,
  obtenerFacturas,
  obtenerFactura,
  anularFactura,
} = require('../controllers/facturacionController');
const { autorizar, ROLES } = require('../middlewares/auth');

const { ADMIN, CAJERO, PROPIETARIO, BARISTA } = ROLES;

router.get('/', autorizar(ADMIN, CAJERO, PROPIETARIO, BARISTA), obtenerFacturas);
router.get('/:id', autorizar(ADMIN, CAJERO, PROPIETARIO), obtenerFactura);
router.post('/', autorizar(ADMIN, CAJERO), crearFactura);
// Anular requiere supervisor: el cajero no puede anular sus propias ventas
router.patch('/:id/anular', autorizar(ADMIN), anularFactura);

module.exports = router;