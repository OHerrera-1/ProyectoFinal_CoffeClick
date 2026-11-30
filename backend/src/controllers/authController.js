const { Usuario, Empleado } = require('../models');
const { firmarToken } = require('../middlewares/auth');
const { verificarPassword } = require('../utils/password');
const { registrarBitacora } = require('../utils/bitacora');

const MAX_INTENTOS = 5;
const MINUTOS_BLOQUEO = 15;

const datosPublicos = (usuario) => ({
  id: usuario.id,
  nombre: usuario.nombre,
  email: usuario.email,
  rol: usuario.rol,
  empleado_id: usuario.empleado_id,
});

// POST /api/auth/login  { email, password }
const login = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const { password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Correo y contraseña son requeridos' });
    }

    const usuario = await Usuario.scope('conPassword').findOne({ where: { email } });
    // Mismo mensaje si el correo no existe o la contraseña es incorrecta (no revela qué correos existen)
    const credencialesInvalidas = () => res.status(401).json({ error: 'Correo o contraseña incorrectos' });

    if (!usuario || !usuario.es_activo) return credencialesInvalidas();

    if (usuario.bloqueado_hasta && usuario.bloqueado_hasta > new Date()) {
      const minutos = Math.ceil((usuario.bloqueado_hasta - new Date()) / 60000);
      return res.status(423).json({ error: `Usuario bloqueado por intentos fallidos. Intente en ${minutos} min` });
    }

    const correcta = await verificarPassword(password, usuario.password_hash);
    if (!correcta) {
      const intentos = usuario.intentos_fallidos + 1;
      const bloquear = intentos >= MAX_INTENTOS;
      await usuario.update({
        intentos_fallidos: bloquear ? 0 : intentos,
        bloqueado_hasta: bloquear ? new Date(Date.now() + MINUTOS_BLOQUEO * 60000) : null,
      });
      await registrarBitacora({ usuario }, bloquear ? 'usuario_bloqueado' : 'login_fallido', {
        entidad: 'usuario', entidad_id: usuario.id, nivel: 'alerta', detalle: { intentos },
      });
      return credencialesInvalidas();
    }

    await usuario.update({ intentos_fallidos: 0, bloqueado_hasta: null, ultimo_acceso: new Date() });
    await registrarBitacora({ usuario }, 'login', { entidad: 'usuario', entidad_id: usuario.id });

    return res.json({ token: firmarToken(usuario), usuario: datosPublicos(usuario) });
  } catch (error) {
    next(error);
  }
};

// GET /api/auth/me -> datos del usuario de la sesión actual
const yo = async (req, res, next) => {
  try {
    const empleado = req.usuario.empleado_id ? await Empleado.findByPk(req.usuario.empleado_id) : null;
    return res.json({ ...datosPublicos(req.usuario), empleado });
  } catch (error) {
    next(error);
  }
};

module.exports = { login, yo, datosPublicos };
