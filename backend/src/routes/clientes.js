const express = require('express');
const router = express.Router();
const {
  obtenerClientes,
  obtenerCliente,
  crearCliente,
  actualizarCliente,
  eliminarCliente,
} = require('../controllers/clientesController');
const { autorizar, ROLES } = require('../middlewares/auth');

const { ADMIN, CAJERO, PROPIETARIO } = ROLES;

router.get('/', autorizar(ADMIN, CAJERO, PROPIETARIO), obtenerClientes);
router.get('/:id', autorizar(ADMIN, CAJERO, PROPIETARIO), obtenerCliente);
router.post('/', autorizar(ADMIN, CAJERO), crearCliente);
router.put('/:id', autorizar(ADMIN, CAJERO), actualizarCliente);
router.delete('/:id', autorizar(ADMIN), eliminarCliente);

module.exports = router;