const express = require('express');
const router = express.Router();
const {
  obtenerUsuarios, crearUsuario, actualizarUsuario, obtenerBitacora,
} = require('../controllers/usuariosController');
const { autorizar, ROLES } = require('../middlewares/auth');

const { ADMIN, PROPIETARIO } = ROLES;

// Bitácora de auditoría: administrador y propietario
router.get('/bitacora', autorizar(ADMIN, PROPIETARIO), obtenerBitacora);

// Gestión de usuarios: solo administrador
router.get('/', autorizar(ADMIN), obtenerUsuarios);
router.post('/', autorizar(ADMIN), crearUsuario);
router.patch('/:id', autorizar(ADMIN), actualizarUsuario);

module.exports = router;