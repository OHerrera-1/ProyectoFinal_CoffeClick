const express = require('express');
const router = express.Router();
const {
  obtenerEmpleados,
  obtenerEmpleado,
  crearEmpleado,
  actualizarEmpleado,
  eliminarEmpleado,
} = require('../controllers/empleadosController');
const {
  simularBoleta,
  generarPlanilla,
  obtenerPlanillas,
  obtenerPlanilla,
  obtenerBoleta,
  marcarPagada,
  anularPlanilla,
  eliminarPlanilla,
} = require('../controllers/nominaController');
const { autorizar, ROLES } = require('../middlewares/auth');

const { ADMIN, CAJERO, PROPIETARIO } = ROLES;
const lectura = autorizar(ADMIN, PROPIETARIO);
const soloAdmin = autorizar(ADMIN);

// El cajero necesita la lista de empleados para abrir su turno
router.get('/empleados', autorizar(ADMIN, PROPIETARIO, CAJERO), obtenerEmpleados);
router.get('/empleados/:id', lectura, obtenerEmpleado);
router.post('/empleados', soloAdmin, crearEmpleado);
router.put('/empleados/:id', soloAdmin, actualizarEmpleado);
router.delete('/empleados/:id', soloAdmin, eliminarEmpleado);

router.post('/calcular', lectura, simularBoleta);

router.get('/planillas', lectura, obtenerPlanillas);
router.get('/planillas/:id', lectura, obtenerPlanilla);
router.get('/planillas/:id/boleta/:empleado_id', lectura, obtenerBoleta);
router.post('/planillas', soloAdmin, generarPlanilla);
router.patch('/planillas/:id/pagar', soloAdmin, marcarPagada);
router.patch('/planillas/:id/anular', soloAdmin, anularPlanilla);
router.delete('/planillas/:id', soloAdmin, eliminarPlanilla);

module.exports = router;
