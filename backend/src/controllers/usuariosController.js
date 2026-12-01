const { Usuario, Empleado, Bitacora } = require('../models');
const { hashPassword, validarPassword } = require('../utils/password');
const { registrarBitacora } = require('../utils/bitacora');
const { Op, UniqueConstraintError } = require('sequelize');
const { ROLES } = require('../middlewares/auth');
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES_USUARIO = Object.values(ROLES);

// GET /api/usuarios
const obtenerUsuarios = async (req, res, next) => {
  try {
    const usuarios = await Usuario.findAll({
      include: [{ model: Empleado, as: 'empleado', attributes: ['id', 'nombre', 'apellido', 'cargo'] }],
      order: [['rol', 'ASC'], ['nombre', 'ASC']],
    });
    return res.json(usuarios);
  } catch (error) {
    next(error);
  }
};

// POST /api/usuarios  { nombre, email, password, rol, empleado_id? }
const crearUsuario = async (req, res, next) => {
  try {
    const {
      nombre: nombreOriginal,
      email: emailOriginal,
      password,
      rol,
      empleado_id: empleadoId,
    } = req.body ?? {};

    const nombre = typeof nombreOriginal === 'string' ? nombreOriginal.trim() : '';
    const email = typeof emailOriginal === 'string' ? emailOriginal.trim().toLowerCase() : '';

    if (!nombre || nombre.length > 150 || email.length > 120 || !EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        error: 'Ingrese un nombre de hasta 150 caracteres y un correo válido de hasta 120 caracteres',
      });
    }

    if (!ROLES_USUARIO.includes(rol)) {
      return res.status(400).json({
        error: `El rol debe ser uno de: ${ROLES_USUARIO.join(', ')}`,
      });
    }

    if (!validarPassword(password)) {
      return res.status(400).json({
        error: 'La contraseña debe tener al menos 8 caracteres, con letras y números',
      });
    }

    if (rol === ROLES.CAJERO && !empleadoId) {
      return res.status(400).json({ error: 'Un usuario cajero debe estar ligado a un empleado' });
    }

    if (empleadoId && !(await Empleado.findByPk(empleadoId))) {
      return res.status(400).json({ error: 'El empleado no existe' });
    }

    const usuario = await Usuario.create({
      nombre,
      email,
      rol,
      empleado_id: empleadoId || null,
      password_hash: await hashPassword(password),
    });

    await registrarBitacora(req, 'usuario_creado', {
      entidad: 'usuario',
      entidad_id: usuario.id,
      detalle: { email, rol },
    });

    const { password_hash: _omitido, ...publico } = usuario.toJSON();
    return res.status(201).json(publico);
  } catch (error) {
    if (error instanceof UniqueConstraintError && Object.hasOwn(error.fields ?? {}, 'email')) {
      return res.status(409).json({ error: 'Ya existe un usuario con ese correo' });
    }

    return next(error);
  }
};

// PATCH /api/usuarios/:id  { rol?, es_activo?, password? }
const actualizarUsuario = async (req, res, next) => {

  try {
    const usuario = await Usuario.findByPk(req.params.id);
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });

    const { rol, es_activo: esActivo, password } = req.body;
    if (usuario.id === req.usuario.id && (esActivo === false || (rol && rol !== usuario.rol))) {
      return res.status(400).json({ error: 'No puede desactivarse ni cambiarse el rol a sí mismo' });
    }
    if (rol !== undefined && !ROLES_USUARIO.includes(rol)) {return res.status(400).json({ error: 'rol inválido' });}
    if (password !== undefined && !validarPassword(password)) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres, con letras y números' });
    }

    const cambios = {};
    if (rol !== undefined) cambios.rol = rol;
    if (esActivo !== undefined) cambios.es_activo = Boolean(esActivo);
    if (password !== undefined) {
      cambios.password_hash = await hashPassword(password);
      cambios.intentos_fallidos = 0;
      cambios.bloqueado_hasta = null;
    }
    await usuario.update(cambios);
    await registrarBitacora(req, 'usuario_modificado', {
      entidad: 'usuario', entidad_id: usuario.id,
      detalle: { rol: cambios.rol, es_activo: cambios.es_activo, cambio_password: password !== undefined },
    });

    return res.json(await Usuario.findByPk(usuario.id));
  } catch (error) {
    next(error);
  }
};

// GET /api/usuarios/bitacora?desde=&hasta=&nivel=&accion=
const obtenerBitacora = async (req, res, next) => {
  try {
    const { desde, hasta, nivel, accion } = req.query;
    const where = {};
    if (nivel) where.nivel = nivel;
    if (accion) where.accion = accion;
    if (desde || hasta) {
      where.fecha = {};
      if (desde) where.fecha[Op.gte] = new Date(`${desde}T00:00:00`);
      if (hasta) where.fecha[Op.lte] = new Date(`${hasta}T23:59:59`);
    }
    const registros = await Bitacora.findAll({ where, order: [['fecha', 'DESC']], limit: 300 });
    return res.json(registros);
  } catch (error) {
    next(error);
  }
};

module.exports = { obtenerUsuarios, crearUsuario, actualizarUsuario, obtenerBitacora };