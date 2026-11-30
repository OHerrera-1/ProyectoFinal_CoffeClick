// Misma regla que backend/src/utils/ivaCalculator.js, para que el total mostrado
// en el POS coincida al centavo con el que calculará el servidor.
//   FCF: precios con IVA incluido -> subtotal = total / 1.13
//   CCF: cada línea se pasa a neto (sin IVA) y el IVA es 13% del subtotal
const IVA_PCT = 13;
const aCentavos = (v) => Math.round(Number(v) * 100);
const quitarIvaC = (c) => Math.round((c * 100) / (100 + IVA_PCT));

export function calcularTotales(items, tipo = 'FCF') {
  const lineasC = items.map((item) => aCentavos(item.precio) * item.cantidad);

  let subtotalC;
  let ivaC;
  let totalC;
  if (tipo === 'CCF') {
    subtotalC = lineasC.reduce((acc, c) => acc + quitarIvaC(c), 0);
    ivaC = Math.round((subtotalC * IVA_PCT) / 100);
    totalC = subtotalC + ivaC;
  } else {
    totalC = lineasC.reduce((acc, c) => acc + c, 0);
    subtotalC = quitarIvaC(totalC);
    ivaC = totalC - subtotalC;
  }

  return { subtotal: subtotalC / 100, iva: ivaC / 100, total: totalC / 100, totalC };
}

export { aCentavos };
