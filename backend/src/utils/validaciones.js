// Validaciones de documentos de El Salvador y de tarjetas de pago.

// ---------------- DUI ----------------
// Formato 00000000-0. El último dígito es verificador:
// cada uno de los 8 dígitos se multiplica por 9,8,7,6,5,4,3,2; se suman;
// verificador = (10 - (suma % 10)) % 10
const DUI_REGEX = /^(\d{8})-(\d)$/;

const digitoVerificadorDUI = (ochoDigitos) => {
  const suma = ochoDigitos
    .split('')
    .reduce((acc, digito, i) => acc + Number(digito) * (9 - i), 0);
  return (10 - (suma % 10)) % 10;
};

const validarDUI = (dui) => {
  const coincidencia = DUI_REGEX.exec(String(dui || '').trim());
  if (!coincidencia) return { valido: false, error: 'El DUI debe tener el formato 00000000-0' };
  if (coincidencia[1] === '00000000') return { valido: false, error: 'El DUI no es válido' };
  if (digitoVerificadorDUI(coincidencia[1]) !== Number(coincidencia[2])) {
    return { valido: false, error: 'El dígito verificador del DUI no es correcto' };
  }
  return { valido: true };
};

// ---------------- NIT ----------------
// Desde la homologación (2021) las personas naturales usan su DUI como NIT.
// Empresas: 0000-000000-000-0 (municipio, fecha, correlativo, verificador).
const NIT_REGEX = /^\d{4}-\d{6}-\d{3}-\d$/;

const validarNIT = (nit) => {
  const valor = String(nit || '').trim();
  if (NIT_REGEX.test(valor)) return { valido: true };
  if (DUI_REGEX.test(valor)) return validarDUI(valor); // DUI homologado como NIT
  return { valido: false, error: 'El NIT debe tener el formato 0000-000000-000-0 o ser un DUI válido' };
};

// ---------------- NRC ----------------
// Número de Registro de Contribuyente: de 1 a 7 dígitos, guion y un verificador (ej. 123456-7)
const NRC_REGEX = /^\d{1,7}-\d$/;

const validarNRC = (nrc) => (NRC_REGEX.test(String(nrc || '').trim())
  ? { valido: true }
  : { valido: false, error: 'El NRC debe tener el formato 123456-7' });

// ---------------- Tarjetas ----------------
// Algoritmo de Luhn: detecta errores de digitación en el número de tarjeta.
const pasaLuhn = (numero) => {
  let suma = 0;
  let duplicar = false;
  for (let i = numero.length - 1; i >= 0; i -= 1) {
    let digito = Number(numero[i]);
    if (duplicar) {
      digito *= 2;
      if (digito > 9) digito -= 9;
    }
    suma += digito;
    duplicar = !duplicar;
  }
  return suma % 10 === 0;
};

const MARCAS = [
  { marca: 'Visa', patron: /^4\d{12}(\d{3}){0,2}$/ },
  { marca: 'Mastercard', patron: /^(5[1-5]\d{14}|2(2[2-9]\d|[3-6]\d{2}|7[01]\d|720)\d{12})$/ },
  { marca: 'American Express', patron: /^3[47]\d{13}$/ },
];

const marcaTarjeta = (numero) => MARCAS.find((m) => m.patron.test(numero))?.marca || null;

// Valida número (Luhn + marca), vencimiento MM/AA y el DUI del titular.
// Devuelve SOLO datos seguros de guardar: últimos 4 dígitos y marca (nunca el número completo).
const validarTarjeta = ({ numero, vencimiento, titular_dui: titularDui } = {}, hoy = new Date()) => {
  const limpio = String(numero || '').replace(/[\s-]/g, '');
  if (!/^\d{13,19}$/.test(limpio)) return { valido: false, error: 'El número de tarjeta debe tener entre 13 y 19 dígitos' };
  if (!pasaLuhn(limpio)) return { valido: false, error: 'El número de tarjeta no es válido' };

  const marca = marcaTarjeta(limpio);
  if (!marca) return { valido: false, error: 'Solo se aceptan tarjetas Visa, Mastercard o American Express' };

  const venc = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(String(vencimiento || '').trim());
  if (!venc) return { valido: false, error: 'El vencimiento debe tener el formato MM/AA' };
  const finDeMes = new Date(2000 + Number(venc[2]), Number(venc[1]), 0, 23, 59, 59);
  if (finDeMes < hoy) return { valido: false, error: 'La tarjeta está vencida' };

  const dui = validarDUI(titularDui);
  if (!dui.valido) return { valido: false, error: `DUI del titular: ${dui.error}` };

  return { valido: true, ultimos4: limpio.slice(-4), marca };
};

module.exports = {
  validarDUI,
  digitoVerificadorDUI,
  validarNIT,
  validarNRC,
  validarTarjeta,
  pasaLuhn,
  marcaTarjeta,
};