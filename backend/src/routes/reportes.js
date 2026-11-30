const express = require('express');
const router = express.Router();
const {
  estadoResultados, rentabilidadProductos, analisisProveedores, recomendaciones, reportePropinas, controlCajeros,
} = require('../controllers/reportesController');
const { autorizar, ROLES } = require('../middlewares/auth');

// Ganancias y evaluaciones: solo propietario y administrador (el cajero y el barista no las ven)
router.use(autorizar(ROLES.PROPIETARIO, ROLES.ADMIN));

router.get('/estado-resultados', estadoResultados);
router.get('/productos', rentabilidadProductos);
router.get('/proveedores', analisisProveedores);
router.get('/recomendaciones', recomendaciones);
router.get('/propinas', reportePropinas);
router.get('/cajeros', controlCajeros);

module.exports = router;