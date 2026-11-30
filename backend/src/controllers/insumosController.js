const { Op } = require('sequelize');
const { Insumo, Producto, AjusteInventario } = require('../models');
const { aplicarAjusteStock } = require('../utils/ajusteStock');

const obtenerInsumos = async (req, res, next) => {
  try {
    const { solo_activos } = req.query;
    const where = {};
    if (solo_activos !== 'false') where.es_activo = true;

    const insumos = await Insumo.findAll({ where, order: [['nombre', 'ASC']] });
    return res.json(insumos);
  } catch (error) {
    next(error);
  }
};

const obtenerInsumo = async (req, res, next) => {
  try {
    const insumo = await Insumo.findByPk(req.params.id);
    if (!insumo) return res.status(404).json({ error: 'Insumo no encontrado' });
    return res.json(insumo);
  } catch (error) {
    next(error);
  }
};

const crearInsumo = async (req, res, next) => {
  try {
    const { nombre, unidad_medida, stock_actual, stock_minimo, costo_unitario } = req.body;

    if (!nombre || !unidad_medida) {
      return res.status(400).json({ error: 'nombre y unidad_medida son requeridos' });
    }

    const insumo = await Insumo.create({
      nombre,
      unidad_medida,
      stock_actual: stock_actual ?? 0,
      stock_minimo: stock_minimo ?? 0,
      costo_unitario: costo_unitario ?? 0,
    });

    return res.status(201).json(insumo);
  } catch (error) {
    next(error);
  }
};

const actualizarInsumo = async (req, res, next) => {
  try {
    const insumo = await Insumo.findByPk(req.params.id);
    if (!insumo) return res.status(404).json({ error: 'Insumo no encontrado' });

    const { nombre, unidad_medida, stock_minimo, costo_unitario } = req.body;

    await insumo.update({
      nombre: nombre ?? insumo.nombre,
      unidad_medida: unidad_medida ?? insumo.unidad_medida,
      stock_minimo: stock_minimo ?? insumo.stock_minimo,
      costo_unitario: costo_unitario ?? insumo.costo_unitario,
    });

    return res.json(insumo);
  } catch (error) {
    next(error);
  }
};

const eliminarInsumo = async (req, res, next) => {
  try {
    const insumo = await Insumo.findByPk(req.params.id);
    if (!insumo) return res.status(404).json({ error: 'Insumo no encontrado' });

    await insumo.update({ es_activo: false });
    return res.json({ mensaje: 'Insumo desactivado correctamente' });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/inventario/insumos/:id/ajustar-stock  { tipo, cantidad, motivo }
const ajustarStock = async (req, res, next) => {
  try {
    const insumo = await Insumo.findByPk(req.params.id);
    if (!insumo) return res.status(404).json({ error: 'Insumo no encontrado' });
    const { status, cuerpo } = await aplicarAjusteStock(req, insumo, { esInsumo: true });
    return res.status(status).json(cuerpo);
  } catch (error) {
    next(error);
  }
};
const obtenerAlertas = async (req, res, next) => {
  try {
    const insumos = await Insumo.findAll({
      where: {
        es_activo: true,
        stock_actual: { [Op.lte]: Insumo.sequelize.col('stock_minimo') },
      },
      order: [['stock_actual', 'ASC']],
    });

    const productos = await Producto.findAll({
      where: {
        es_activo: true,
        tipo: 'reventa',
        stock_actual: { [Op.lte]: Producto.sequelize.col('stock_minimo') },
      },
      order: [['stock_actual', 'ASC']],
    });

    return res.json({ total: insumos.length + productos.length, insumos, productos });
  } catch (error) {
    next(error);
  }
};

// GET /api/inventario/ajustes?desde=&hasta=  -> historial de mermas y conteos
const obtenerAjustes = async (req, res, next) => {
  try {
    const { desde, hasta } = req.query;
    const where = {};
    if (desde || hasta) {
      where.fecha = {};
      if (desde) where.fecha[Op.gte] = new Date(`${desde}T00:00:00`);
      if (hasta) where.fecha[Op.lte] = new Date(`${hasta}T23:59:59`);
    }
    const ajustes = await AjusteInventario.findAll({ where, order: [['fecha', 'DESC']], limit: 300 });
    return res.json(ajustes);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  obtenerAjustes,
  obtenerInsumos,
  obtenerInsumo,
  crearInsumo,
  actualizarInsumo,
  eliminarInsumo,
  ajustarStock,
  obtenerAlertas,
};