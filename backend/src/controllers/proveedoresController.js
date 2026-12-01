const { Op, fn, col, where: whereSql } = require('sequelize');
const { Proveedor, CuentaPorPagar } = require('../models');
const { validarNIT, validarNRC } = require('../utils/validaciones');
const { registrarBitacora } = require('../utils/bitacora');

const limpiar = (v) => (v === undefined || v === null ? v : String(v).trim() || null);

// Valida los campos que vengan (los vacíos se permiten: NIT/NRC son opcionales)
const validarDatos = ({ nit, nrc, dias_credito: diasCredito }) => {
  if (nit) {
    const r = validarNIT(nit);
    if (!r.valido) return r.error;
  }
  if (nrc) {
    const r = validarNRC(nrc);
    if (!r.valido) return r.error;
  }
  if (diasCredito !== undefined && (!Number.isInteger(Number(diasCredito)) || Number(diasCredito) < 0)) {
    return 'dias_credito debe ser un entero mayor o igual a 0';
  }
  return null;
};

// Busca un proveedor ya registrado (activo o dado de baja) por NIT o, si no hay NIT, por nombre
const buscarExistente = (nombre, nit, excluirId) => Proveedor.findOne({
  where: {
    ...(excluirId ? { id: { [Op.ne]: excluirId } } : {}),
    [Op.or]: [
      ...(nit ? [{ nit }] : []),
      whereSql(fn('lower', col('nombre')), String(nombre).trim().toLowerCase()),
    ],
  },
});

// GET /api/compras/proveedores?solo_activos=false
const obtenerProveedores = async (req, res, next) => {
  try {
    const condicion = {};
    if (req.query.solo_activos !== 'false') condicion.es_activo = true;
    const proveedores = await Proveedor.findAll({ where: condicion, order: [['es_activo', 'DESC'], ['nombre', 'ASC']] });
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

// POST /api/compras/proveedores
// Si el proveedor ya existía y fue dado de baja, se REACTIVA (conserva su historial de compras
// y cuentas por pagar) en lugar de crear un duplicado.
const crearProveedor = async (req, res, next) => {
  try {
    const datos = {
      nombre: limpiar(req.body.nombre),
      nit: limpiar(req.body.nit),
      nrc: limpiar(req.body.nrc),
      telefono: limpiar(req.body.telefono),
      email: limpiar(req.body.email),
      direccion: limpiar(req.body.direccion),
      dias_credito: req.body.dias_credito,
    };
    if (!datos.nombre) return res.status(400).json({ error: 'El nombre del proveedor es requerido' });
    const mensaje = validarDatos(datos);
    if (mensaje) return res.status(400).json({ error: mensaje });

    const existente = await buscarExistente(datos.nombre, datos.nit);
    if (existente) {
      if (existente.es_activo) {
        return res.status(409).json({ error: `El proveedor ya está registrado (${existente.nombre}, id ${existente.id})`, proveedor: existente });
      }
      // Solo se actualizan los campos que vienen con valor: no se borran el NIT/NRC ya registrados
      const conValor = Object.fromEntries(Object.entries(datos).filter(([, v]) => v !== null && v !== undefined && v !== ''));
      await existente.update({ ...conValor, es_activo: true });
      await registrarBitacora(req, 'proveedor_reactivado', { entidad: 'proveedor', entidad_id: existente.id, detalle: { nombre: existente.nombre } });
      return res.status(200).json({ ...existente.toJSON(), reactivado: true });
    }

    const proveedor = await Proveedor.create({ ...datos, dias_credito: datos.dias_credito ?? 30 });
    await registrarBitacora(req, 'proveedor_creado', { entidad: 'proveedor', entidad_id: proveedor.id, detalle: { nombre: proveedor.nombre } });
    return res.status(201).json(proveedor);
  } catch (error) {
    next(error);
  }
};

const actualizarProveedor = async (req, res, next) => {
  try {
    const proveedor = await Proveedor.findByPk(req.params.id);
    if (!proveedor) return res.status(404).json({ error: 'Proveedor no encontrado' });

    const datos = {
      nombre: limpiar(req.body.nombre) ?? proveedor.nombre,
      nit: req.body.nit !== undefined ? limpiar(req.body.nit) : proveedor.nit,
      nrc: req.body.nrc !== undefined ? limpiar(req.body.nrc) : proveedor.nrc,
      telefono: req.body.telefono !== undefined ? limpiar(req.body.telefono) : proveedor.telefono,
      email: req.body.email !== undefined ? limpiar(req.body.email) : proveedor.email,
      direccion: req.body.direccion !== undefined ? limpiar(req.body.direccion) : proveedor.direccion,
      dias_credito: req.body.dias_credito ?? proveedor.dias_credito,
    };
    const mensaje = validarDatos(datos);
    if (mensaje) return res.status(400).json({ error: mensaje });

    const duplicado = await buscarExistente(datos.nombre, datos.nit, proveedor.id);
    if (duplicado) return res.status(409).json({ error: `Ya existe otro proveedor con ese nombre o NIT (${duplicado.nombre})` });

    await proveedor.update(datos);
    return res.json(proveedor);
  } catch (error) {
    next(error);
  }
};

// Baja lógica. No se permite si tiene cuentas por pagar pendientes.
const eliminarProveedor = async (req, res, next) => {
  try {
    const proveedor = await Proveedor.findByPk(req.params.id);
    if (!proveedor) return res.status(404).json({ error: 'Proveedor no encontrado' });

    const pendientes = await CuentaPorPagar.count({ where: { proveedor_id: proveedor.id, estado: ['pendiente', 'parcial'] } });
    if (pendientes > 0) {
      return res.status(400).json({ error: `No se puede dar de baja: tiene ${pendientes} cuenta(s) por pagar pendiente(s)` });
    }

    await proveedor.update({ es_activo: false });
    await registrarBitacora(req, 'proveedor_baja', { entidad: 'proveedor', entidad_id: proveedor.id, detalle: { nombre: proveedor.nombre } });
    return res.json({ mensaje: 'Proveedor dado de baja correctamente' });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/compras/proveedores/:id/reactivar
const reactivarProveedor = async (req, res, next) => {
  try {
    const proveedor = await Proveedor.findByPk(req.params.id);
    if (!proveedor) return res.status(404).json({ error: 'Proveedor no encontrado' });
    if (proveedor.es_activo) return res.status(400).json({ error: 'El proveedor ya está activo' });

    await proveedor.update({ es_activo: true });
    await registrarBitacora(req, 'proveedor_reactivado', { entidad: 'proveedor', entidad_id: proveedor.id, detalle: { nombre: proveedor.nombre } });
    return res.json(proveedor);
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
  reactivarProveedor,
};