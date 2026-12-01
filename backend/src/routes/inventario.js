const express = require('express');
const router = express.Router();
const {
  obtenerInsumos,
  obtenerInsumo,
  crearInsumo,
  actualizarInsumo,
  eliminarInsumo,
  ajustarStock,
  obtenerAlertas,
  obtenerAjustes,
} = require('../controllers/insumosController');
const {
  obtenerProductos,
  obtenerProducto,
  crearProducto,
  actualizarProducto,
  eliminarProducto,
  obtenerReceta,
  guardarReceta,
  agregarIngrediente,
  eliminarIngrediente,
  ajustarStockReventa,
} = require('../controllers/productosController');
const { autorizar, ROLES } = require('../middlewares/auth');

const { ADMIN, CAJERO, BARISTA, PROPIETARIO } = ROLES;
const todos = autorizar(ADMIN, CAJERO, BARISTA, PROPIETARIO);
const soloAdmin = autorizar(ADMIN);
// Ajustes de stock: administrador y barista (siempre con motivo y quedan en bitácora)
const ajustes = autorizar(ADMIN, BARISTA);

router.get('/alertas', todos, obtenerAlertas);
router.get('/ajustes', autorizar(ADMIN, PROPIETARIO), obtenerAjustes);

router.get('/insumos', todos, obtenerInsumos);
router.get('/insumos/:id', todos, obtenerInsumo);
router.post('/insumos', soloAdmin, crearInsumo);
router.put('/insumos/:id', soloAdmin, actualizarInsumo);
router.delete('/insumos/:id', soloAdmin, eliminarInsumo);
router.patch('/insumos/:id/ajustar-stock', ajustes, ajustarStock);

router.get('/productos', todos, obtenerProductos);
router.get('/productos/:id', todos, obtenerProducto);
router.post('/productos', soloAdmin, crearProducto);
router.put('/productos/:id', soloAdmin, actualizarProducto);
router.delete('/productos/:id', soloAdmin, eliminarProducto);
router.patch('/productos/:id/ajustar-stock', ajustes, ajustarStockReventa);

router.get('/productos/:id/receta', todos, obtenerReceta);
router.put('/productos/:id/receta', soloAdmin, guardarReceta);
router.post('/productos/:id/receta', soloAdmin, agregarIngrediente);
router.delete('/productos/:id/receta/:insumo_id', soloAdmin, eliminarIngrediente);

module.exports = router;