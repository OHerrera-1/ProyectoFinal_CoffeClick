// Mismas validaciones que backend/src/utils/validaciones.js, para avisar al usuario
// antes de enviar. El backend vuelve a validar siempre (la validación del navegador se puede saltar).

export const digitoVerificadorDUI = (ochoDigitos) => {
  const suma = ochoDigitos.split('').reduce((acc, d, i) => acc + Number(d) * (9 - i), 0);
  return (10 - (suma % 10)) % 10;
};

export const validarDUI = (dui) => {
  const m = /^(\d{8})-(\d)$/.exec(String(dui || '').trim());
  if (!m) return 'Formato 00000000-0';
  if (m[1] === '00000000' || digitoVerificadorDUI(m[1]) !== Number(m[2])) return 'Dígito verificador incorrecto';
  return null;
};

export const validarNIT = (nit) => {
  const valor = String(nit || '').trim();
  if (/^\d{4}-\d{6}-\d{3}-\d$/.test(valor)) return null;
  if (/^\d{8}-\d$/.test(valor)) return validarDUI(valor);
  return 'Formato 0000-000000-000-0 o DUI';
};

export const validarNRC = (nrc) => (/^\d{1,7}-\d$/.test(String(nrc || '').trim()) ? null : 'Formato 123456-7');

export const pasaLuhn = (numero) => {
  let suma = 0;
  let duplicar = false;
  for (let i = numero.length - 1; i >= 0; i -= 1) {
    let d = Number(numero[i]);
    if (duplicar) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    suma += d;
    duplicar = !duplicar;
  }
  return suma % 10 === 0;
};

export const marcaTarjeta = (numero) => {
  const n = String(numero || '').replace(/\D/g, '');
  if (/^4/.test(n)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(n)) return 'Mastercard';
  if (/^3[47]/.test(n)) return 'American Express';
  return null;
};

// Devuelve un objeto { campo: mensaje } con los errores encontrados (vacío si todo está bien)
export const validarDatosTarjeta = ({ numero, vencimiento, titular_dui: dui, referencia }) => {
  const errores = {};
  const limpio = String(numero || '').replace(/[\s-]/g, '');
  if (!/^\d{13,19}$/.test(limpio)) errores.numero = 'Entre 13 y 19 dígitos';
  else if (!pasaLuhn(limpio)) errores.numero = 'Número de tarjeta inválido';
  else if (!marcaTarjeta(limpio)) errores.numero = 'Solo Visa, Mastercard o Amex';

  const v = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(String(vencimiento || '').trim());
  if (!v) errores.vencimiento = 'Formato MM/AA';
  else if (new Date(2000 + Number(v[2]), Number(v[1]), 0, 23, 59, 59) < new Date()) errores.vencimiento = 'Tarjeta vencida';

  const errorDui = validarDUI(dui);
  if (errorDui) errores.titular_dui = errorDui;

  if (!/^[A-Za-z0-9-]{6,40}$/.test(String(referencia || '').trim())) errores.referencia = 'Mínimo 6 caracteres';
  return errores;
};

// Formatea el número en grupos de 4 mientras se escribe
export const formatearTarjeta = (valor) => String(valor).replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');
