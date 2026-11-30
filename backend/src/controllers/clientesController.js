const { Op } = require('sequelize');
const { Cliente } = require('../models');
const { validarNIT, validarNRC } = require('../utils/validaciones');

const TIPOS = ['consumidor_final', 'juridico'];

// Valida los datos fiscales: un contribuyente (CCF) necesita NIT (o DUI homologado) y NRC válidos
const validarCliente = ({ nombre, tipo, nit, nrc }, esNuevo) => {
  if (esNuevo && (!nombre || !String(nombre).trim())) return 'El nombre del cliente es requerido';
  if (tipo !== undefined && !TIPOS.includes(tipo)) return 'tipo debe ser consumidor_final o juridico';
  if (tipo === 'juridico' && (!nit || !nrc)) return 'Un cliente contribuyente requiere NIT y NRC';
  if (nit) {
    const r = validarNIT(nit);
    if (!r.valido) return r.error;
  }
  if (nrc) {
    const r = validarNRC(nrc);
    if (!r.valido) return r.error;
  }
  return null;
};

// GET /api/clientes?tipo=&buscar=
const obtenerClientes = async (req, res, next) => {
  try {
    const { tipo, buscar, solo_activos } = req.query;
    const where = {};
    if (tipo) where.tipo = tipo;
    if (solo_activos !== 'false') where.es_activo = true;
    if (buscar) {
      where[Op.or] = [
        { nombre: { [Op.iLike]: `%${buscar}%` } },
        { nit: { [Op.iLike]: `%${buscar}%` } },
        { nrc: { [Op.iLike]: `%${buscar}%` } },
      ];
    }

    const clientes = await Cliente.findAll({ where, order: [['nombre', 'ASC']] });
    return res.json(clientes);
  } catch (error) {
    next(error);
  }
};

const obtenerCliente = async (req, res, next) => {
  try {
    const cliente = await Cliente.findByPk(req.params.id);
    if (!cliente) return res.status(404).json({ error: 'Cliente no encontrado' });
    return res.json(cliente);
  } catch (error) {
    next(error);
  }
};

const crearCliente = async (req, res, next) => {
  try {
    const { nombre, tipo = 'consumidor_final', nit, nrc, direccion, telefono, email } = req.body;
    const mensaje = validarCliente({ nombre, tipo, nit, nrc }, true);
    if (mensaje) return res.status(400).json({ error: mensaje });

    const cliente = await Cliente.create({
      nombre: String(nombre).trim(), tipo, nit, nrc, direccion, telefono, email,
    });
    return res.status(201).json(cliente);
  } catch (error) {
    next(error);
  }
};

const actualizarCliente = async (req, res, next) => {
  try {
    const cliente = await Cliente.findByPk(req.params.id);
    if (!cliente) return res.status(404).json({ error: 'Cliente no encontrado' });

    const datos = {
      nombre: req.body.nombre ?? cliente.nombre,
      tipo: req.body.tipo ?? cliente.tipo,
      nit: req.body.nit ?? cliente.nit,
      nrc: req.body.nrc ?? cliente.nrc,
      direccion: req.body.direccion ?? cliente.direccion,
      telefono: req.body.telefono ?? cliente.telefono,
      email: req.body.email ?? cliente.email,
    };
    const mensaje = validarCliente(datos, false);
    if (mensaje) return res.status(400).json({ error: mensaje });

    await cliente.update(datos);
    return res.json(cliente);
  } catch (error) {
    next(error);
  }
};

// Baja lógica: sus facturas se conservan
const eliminarCliente = async (req, res, next) => {
  try {
    const cliente = await Cliente.findByPk(req.params.id);
    if (!cliente) return res.status(404).json({ error: 'Cliente no encontrado' });
    await cliente.update({ es_activo: false });
    return res.json({ mensaje: 'Cliente dado de baja correctamente' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  obtenerClientes,
  obtenerCliente,
  crearCliente,
  actualizarCliente,
  eliminarCliente,
};
