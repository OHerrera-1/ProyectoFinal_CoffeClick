const { Proveedor } = require('../models');

const obtenerProveedores = async (req, res, next) => {
  try {
    const where = {};
    if (req.query.solo_activos !== 'false') where.es_activo = true;
    const proveedores = await Proveedor.findAll({ where, order: [['nombre', 'ASC']] });
    return res.json(proveedores);
  } catch (error) {
    next(error);
  }
};

const obtenerProveedor = async (req, res, next) => {
  try {
    const proveedor = await Proveedor.findByPk(req.params.id);
    if (!proveedor) return res.status(404).json({ error: 'Proveedor no encontrado' });
    return res.json(proveedor);
  } catch (error) {
    next(error);
  }
};

const crearProveedor = async (req, res, next) => {
  try {
    const { nombre, nit, nrc, telefono, email, direccion, dias_credito } = req.body;
    if (!nombre) return res.status(400).json({ error: 'El nombre del proveedor es requerido' });

    if (dias_credito !== undefined && (!Number.isInteger(Number(dias_credito)) || Number(dias_credito) < 0)) {
      return res.status(400).json({ error: 'dias_credito debe ser un entero mayor o igual a 0' });
    }

    const proveedor = await Proveedor.create({
      nombre, nit, nrc, telefono, email, direccion,
      dias_credito: dias_credito ?? 30,
    });
    return res.status(201).json(proveedor);
  } catch (error) {
    next(error);
  }
};

const actualizarProveedor = async (req, res, next) => {
  try {
    const proveedor = await Proveedor.findByPk(req.params.id);
    if (!proveedor) return res.status(404).json({ error: 'Proveedor no encontrado' });

    const { nombre, nit, nrc, telefono, email, direccion, dias_credito } = req.body;
    if (dias_credito !== undefined && (!Number.isInteger(Number(dias_credito)) || Number(dias_credito) < 0)) {
      return res.status(400).json({ error: 'dias_credito debe ser un entero mayor o igual a 0' });
    }

    await proveedor.update({
      nombre: nombre ?? proveedor.nombre,
      nit: nit ?? proveedor.nit,
      nrc: nrc ?? proveedor.nrc,
      telefono: telefono ?? proveedor.telefono,
      email: email ?? proveedor.email,
      direccion: direccion ?? proveedor.direccion,
      dias_credito: dias_credito ?? proveedor.dias_credito,
    });
    return res.json(proveedor);
  } catch (error) {
    next(error);
  }
};

// Baja lógica
const eliminarProveedor = async (req, res, next) => {
  try {
    const proveedor = await Proveedor.findByPk(req.params.id);
    if (!proveedor) return res.status(404).json({ error: 'Proveedor no encontrado' });
    await proveedor.update({ es_activo: false });
    return res.json({ mensaje: 'Proveedor dado de baja correctamente' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  obtenerProveedores,
  obtenerProveedor,
  crearProveedor,
  actualizarProveedor,
  eliminarProveedor,
};
