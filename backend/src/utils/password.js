const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);
const LONGITUD_CLAVE = 64;

// Guarda "sal:hash" en hexadecimal. scrypt es lento a propósito para dificultar
// ataques de fuerza bruta si alguien obtiene la base de datos.
const hashPassword = async (password) => {
  const sal = crypto.randomBytes(16).toString('hex');
  const hash = await scrypt(password, sal, LONGITUD_CLAVE);
  return `${sal}:${hash.toString('hex')}`;
};

// Compara en tiempo constante para no filtrar información por el tiempo de respuesta
const verificarPassword = async (password, guardado) => {
  const [sal, hashHex] = String(guardado || '').split(':');
  if (!sal || !hashHex) return false;
  const esperado = Buffer.from(hashHex, 'hex');
  const calculado = await scrypt(password, sal, esperado.length);
  return crypto.timingSafeEqual(esperado, calculado);
};

// Mínimo 8 caracteres, con letras y números
const validarPassword = (password) => (
  typeof password === 'string' && password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password)
);

module.exports = { hashPassword, verificarPassword, validarPassword };
