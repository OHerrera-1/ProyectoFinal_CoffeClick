const jwt = require('jsonwebtoken');
const { Usuario } = require('../models');

const ROLES = {
  ADMIN: 'administrador',
  CAJERO: 'cajero',
  BARISTA: 'barista',
  PROPIETARIO: 'propietario',
};

const secreto = () => {
  if (!process.env.JWT_SECRET) throw new Error('Falta JWT_SECRET en el archivo .env');
  return process.env.JWT_SECRET;
};

const firmarToken = (usuario) => jwt.sign(
  { id: usuario.id, rol: usuario.rol },
  secreto(),
  { expiresIn: process.env.JWT_EXPIRA || '10h' }
);

// Verifica el token "Authorization: Bearer <token>" y carga el usuario vigente.
// Se consulta la BD en cada petición para que un usuario desactivado pierda acceso de inmediato.
const autenticar = async (req, res, next) => {
  const [tipo, token] = String(req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Debe iniciar sesión' });
  }

  try {
    const datos = jwt.verify(token, secreto());
    const usuario = await Usuario.findByPk(datos.id);
    if (!usuario || !usuario.es_activo) {
      return res.status(401).json({ error: 'El usuario no existe o está desactivado' });
    }
    req.usuario = usuario;
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError' || error.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'La sesión expiró o no es válida. Inicie sesión de nuevo' });
    }
    return next(error);
  }
};

// Permite el paso solo a los roles indicados: autorizar('administrador', 'cajero')
const autorizar = (...roles) => (req, res, next) => {
  if (!req.usuario || !roles.includes(req.usuario.rol)) {
    return res.status(403).json({ error: 'No tiene permiso para realizar esta acción' });
  }
  return next();
};

module.exports = { ROLES, firmarToken, autenticar, autorizar };