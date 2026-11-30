// Carga datos iniciales para que el sistema funcione en cualquier equipo recién clonado.
// ATENCIÓN: borra y vuelve a crear TODAS las tablas.  Uso:  npm run seed
//
// Además del catálogo, genera 30 días de historial de DEMOSTRACIÓN (ventas, turnos, compras,
// planillas, mermas) para que los reportes y gráficas tengan datos. Usa un generador
// aleatorio con semilla fija: en cualquier computadora se generan los mismos datos.
require('dotenv').config();
const { sequelize } = require('../config/database');
const {
  Insumo, Producto, Receta, Cliente, Empleado, Proveedor, Usuario, Factura, DetalleFactura,
  PagoFactura, Turno, MovimientoCaja, Compra, DetalleCompra, CuentaPorPagar, PagoProveedor,
  Planilla, DetallePlanilla, AjusteInventario, Bitacora,
} = require('../models');
const { hashPassword } = require('../utils/password');
const { calcularMontos } = require('../utils/ivaCalculator');
const { calcularBoletaQuincenal } = require('../utils/nominaCalculator');
const { digitoVerificadorDUI } = require('../utils/validaciones');

// ---------------- Catálogo ----------------
// [clave, nombre, unidad, stock_actual, stock_minimo, costo_unitario]
const INSUMOS = [
  ['cafe', 'Café de especialidad (grano)', 'g', 5000, 1000, 0.026],
  ['leche', 'Leche entera', 'ml', 20000, 5000, 0.0012],
  ['avena', 'Leche de avena barista', 'ml', 1200, 1500, 0.003],     // bajo el mínimo -> alerta
  ['vaso12', 'Vaso 12oz', 'unidad', 300, 80, 0.08],
  ['vaso16', 'Vaso 16oz', 'unidad', 300, 80, 0.10],
  ['tapadera', 'Tapadera', 'unidad', 600, 150, 0.03],
  ['vineta', 'Viñeta', 'unidad', 600, 150, 0.02],
  ['caramelo', 'Sirope de caramelo', 'ml', 2000, 500, 0.01],
  ['vainilla', 'Sirope de vainilla', 'ml', 2000, 500, 0.01],
  ['cacao', 'Cacao en polvo', 'g', 2000, 400, 0.015],
  ['agua', 'Agua filtrada', 'ml', 50000, 10000, 0.0002],
  ['hielo', 'Hielo', 'g', 20000, 5000, 0.0005],
  ['chai', 'Concentrado de té chai', 'ml', 3000, 800, 0.012],
  ['matcha', 'Matcha ceremonial', 'g', 500, 100, 0.25],
  ['crema', 'Crema batida', 'ml', 2000, 500, 0.006],
  ['harina', 'Harina de trigo', 'g', 10000, 2000, 0.002],
  ['mantequilla', 'Mantequilla', 'g', 3000, 800, 0.009],
  ['huevo', 'Huevo', 'unidad', 120, 30, 0.18],
  ['azucar', 'Azúcar', 'g', 5000, 1000, 0.0015],
  ['bolsa', 'Bolsa de papel para pan', 'unidad', 300, 80, 0.05],
];

const EMPAQUE_16 = { vaso16: 1, tapadera: 1, vineta: 1 };
const EMPAQUE_12 = { vaso12: 1, tapadera: 1, vineta: 1 };

// peso = popularidad relativa en el historial de demostración
const ELABORADOS = [
  { nombre: 'Espresso', categoria: 'Espresso Bar', precio: 1.75, peso: 6, receta: { cafe: 9, vaso12: 1, vineta: 1 } },
  { nombre: 'Americano Grande', categoria: 'Espresso Bar', precio: 2.50, peso: 10, receta: { cafe: 18, agua: 300, ...EMPAQUE_16 } },
  // Ejemplo exacto del enunciado: 18g café, 250ml leche, 1 vaso 16oz, 1 tapadera, 1 viñeta
  { nombre: 'Latte Grande', categoria: 'Espresso Bar', precio: 3.50, peso: 14, receta: { cafe: 18, leche: 250, ...EMPAQUE_16 } },
  { nombre: 'Latte Mediano', categoria: 'Espresso Bar', precio: 3.00, peso: 8, receta: { cafe: 18, leche: 180, ...EMPAQUE_12 } },
  { nombre: 'Cappuccino Grande', categoria: 'Espresso Bar', precio: 3.50, peso: 9, receta: { cafe: 18, leche: 200, ...EMPAQUE_16 } },
  { nombre: 'Caramel Latte', categoria: 'Especialidad', precio: 3.95, peso: 11, receta: { cafe: 18, leche: 250, caramelo: 30, ...EMPAQUE_16 } },
  { nombre: 'Vainilla Latte', categoria: 'Especialidad', precio: 3.95, peso: 6, receta: { cafe: 18, leche: 250, vainilla: 30, ...EMPAQUE_16 } },
  { nombre: 'Mocha', categoria: 'Especialidad', precio: 4.00, peso: 7, receta: { cafe: 18, leche: 220, cacao: 20, crema: 30, ...EMPAQUE_16 } },
  { nombre: 'Latte de Avena', categoria: 'Especialidad', precio: 4.10, peso: 4, receta: { cafe: 18, avena: 250, ...EMPAQUE_16 } },
  { nombre: 'Cold Brew', categoria: 'Fríos', precio: 3.75, peso: 7, receta: { cafe: 30, agua: 300, hielo: 150, ...EMPAQUE_16 } },
  { nombre: 'Frappé de Caramelo', categoria: 'Fríos', precio: 4.50, peso: 8, receta: { cafe: 18, leche: 150, hielo: 200, caramelo: 40, crema: 30, ...EMPAQUE_16 } },
  { nombre: 'Chocolate Caliente', categoria: 'Sin café', precio: 3.25, peso: 4, receta: { cacao: 30, leche: 250, azucar: 15, ...EMPAQUE_12 } },
  { nombre: 'Chai Latte', categoria: 'Sin café', precio: 3.75, peso: 5, receta: { chai: 120, leche: 180, ...EMPAQUE_16 } },
  { nombre: 'Matcha Latte', categoria: 'Sin café', precio: 4.25, peso: 4, receta: { matcha: 4, leche: 250, ...EMPAQUE_16 } },
  { nombre: 'Croissant de Mantequilla', categoria: 'Panadería', precio: 2.50, peso: 6, receta: { harina: 60, mantequilla: 30, huevo: 1, azucar: 5, bolsa: 1 } },
  { nombre: 'Muffin de Chocolate', categoria: 'Panadería', precio: 2.25, peso: 4, receta: { harina: 50, cacao: 10, huevo: 1, azucar: 20, mantequilla: 15, bolsa: 1 } },
];

// Productos de REVENTA: se compran empacados; su costo viene de las compras
const REVENTA = [
  { nombre: 'Agua embotellada 600ml', categoria: 'Bebidas empacadas', precio: 1.00, stock: 48, minimo: 12, costo: 0.40, peso: 4 },
  { nombre: 'Jugo de naranja 350ml', categoria: 'Bebidas empacadas', precio: 1.75, stock: 24, minimo: 6, costo: 0.80, peso: 2 },
  { nombre: 'Café molido 1 lb', categoria: 'Café para llevar', precio: 9.50, stock: 20, minimo: 5, costo: 5.00, peso: 1 },
  { nombre: 'Galletas de avena (paquete)', categoria: 'Snacks', precio: 1.50, stock: 8, minimo: 10, costo: 0.65, peso: 2 }, // alerta
];

const dui = (ochoDigitos) => `${ochoDigitos}-${digitoVerificadorDUI(ochoDigitos)}`;

// Datos ficticios de ejemplo (DUI con dígito verificador válido)
const CLIENTES = [
  { nombre: 'Consumidor Final', tipo: 'consumidor_final' },
  { nombre: 'Eventos Corporativos Ejemplo, S.A. de C.V.', tipo: 'juridico', nit: '0614-010190-101-1', nrc: '123456-7', direccion: 'San Salvador' },
  { nombre: 'Oficinas Demo, S.A. de C.V.', tipo: 'juridico', nit: '0614-020290-102-2', nrc: '765432-1', direccion: 'Santa Tecla' },
];

const EMPLEADOS = [
  { nombre: 'Ana', apellido: 'Martínez', dui: dui('01234567'), cargo: 'gerente', salario_mensual: 1200, fecha_contratacion: '2025-01-06' },
  { nombre: 'Luis', apellido: 'Hernández', dui: dui('02345678'), cargo: 'barista', salario_mensual: 450, fecha_contratacion: '2025-03-01' },
  { nombre: 'María', apellido: 'López', dui: dui('03456789'), cargo: 'barista', salario_mensual: 450, fecha_contratacion: '2025-06-16' },
  { nombre: 'José', apellido: 'Ramírez', dui: dui('04567890'), cargo: 'cajero', salario_mensual: 500, fecha_contratacion: '2025-02-10' },
  { nombre: 'Sofía', apellido: 'Castillo', dui: dui('05678901'), cargo: 'cajero', salario_mensual: 500, fecha_contratacion: '2025-08-01' },
];

const PROVEEDORES = [
  { clave: 'cafe', nombre: 'Beneficio de Café Ejemplo', nit: '0614-030390-103-3', nrc: '111111-1', dias_credito: 30 },
  { clave: 'lacteos', nombre: 'Lácteos Demo', nit: '0614-040490-104-4', nrc: '222222-2', dias_credito: 15 },
  { clave: 'lacteos2', nombre: 'Distribuidora Láctea Norte', nit: '0614-060690-106-6', nrc: '444444-4', dias_credito: 15 },
  { clave: 'empaques', nombre: 'Empaques y Desechables Demo', nit: '0614-050590-105-5', nrc: '333333-3', dias_credito: 30 },
  { clave: 'abarrotes', nombre: 'Abarrotes Mayoristas Demo', nit: '0614-070790-107-7', nrc: '555555-5', dias_credito: 0 },
];

// Usuarios de demostración. Cambiar las contraseñas antes de usar el sistema en producción.
const USUARIOS = [
  { nombre: 'Ana Martínez', email: 'admin@coffeclick.sv', password: 'Admin2026', rol: 'administrador', empleado: 0 },
  { nombre: 'Propietario CoffeClick', email: 'propietario@coffeclick.sv', password: 'Dueno2026', rol: 'propietario', empleado: null },
  { nombre: 'José Ramírez', email: 'cajero@coffeclick.sv', password: 'Cajero2026', rol: 'cajero', empleado: 3 },
  { nombre: 'Sofía Castillo', email: 'cajera2@coffeclick.sv', password: 'Cajero2026', rol: 'cajero', empleado: 4 },
  { nombre: 'Luis Hernández', email: 'barista@coffeclick.sv', password: 'Barista2026', rol: 'barista', empleado: 1 },
];

// ---------------- Utilidades del historial ----------------
// Generador pseudoaleatorio con semilla (mulberry32): mismos datos en cada ejecución
const crearAleatorio = (semilla) => {
  let a = semilla;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const azar = crearAleatorio(2026);
const entero = (min, max) => min + Math.floor(azar() * (max - min + 1));
const elegirPonderado = (lista) => {
  const total = lista.reduce((a, x) => a + x.peso, 0);
  let r = azar() * total;
  return lista.find((x) => { r -= x.peso; return r <= 0; }) || lista[lista.length - 1];
};
const fechaISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const diaRelativo = (dias, hora = 0, minuto = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  d.setHours(hora, minuto, 0, 0);
  return d;
};
const aC = (v) => Math.round(Number(v) * 100);

// ---------------- Historial de demostración ----------------
const generarHistorial = async (ctx) => {
  const { productos, costoProducto, empleados, clientes, proveedores, insumoPorClave, adminId } = ctx;
  const correlativos = {};
  const siguienteCorrelativo = (tipo, fecha) => {
    const clave = `${tipo}-${fecha.getFullYear()}`;
    correlativos[clave] = (correlativos[clave] || 0) + 1;
    return `${clave}-${String(correlativos[clave]).padStart(6, '0')}`;
  };
  let referencia = 100000;
  const cajeros = [empleados[3], empleados[4]]; // José (mañana) y Sofía (tarde)
  const bitacora = [];

  for (let diasAtras = 30; diasAtras >= 1; diasAtras -= 1) {
    for (const [indiceTurno, cajero] of cajeros.entries()) {
      const horaInicio = indiceTurno === 0 ? 7 : 13;
      const turno = await Turno.create({
        cajero_id: cajero.id,
        cajero_nombre: `${cajero.nombre} ${cajero.apellido}`,
        fecha_apertura: diaRelativo(-diasAtras, horaInicio),
        fecha_cierre: diaRelativo(-diasAtras, horaInicio + 6),
        monto_apertura: 50,
        estado: 'cerrado',
      });

      // Fines de semana se vende más
      const diaSemana = diaRelativo(-diasAtras).getDay();
      const cantidadFacturas = entero(14, 22) + (diaSemana === 0 || diaSemana === 6 ? 8 : 0);
      const esperadoC = { efectivo: 5000, tarjeta: 0, bitcoin: 0, chivo_wallet: 0 };

      for (let n = 0; n < cantidadFacturas; n += 1) {
        const fecha = diaRelativo(-diasAtras, horaInicio + entero(0, 5), entero(0, 59));
        const lineas = new Map();
        const cantidadLineas = entero(1, 3);
        for (let k = 0; k < cantidadLineas; k += 1) {
          const p = elegirPonderado(productos);
          lineas.set(p.id, (lineas.get(p.id) || 0) + (azar() < 0.15 ? 2 : 1));
        }
        const esCCF = azar() < 0.05;
        const tipo = esCCF ? 'CCF' : 'FCF';
        const items = [...lineas].map(([id, cantidad]) => {
          const p = productos.find((x) => x.id === id);
          return { producto_id: id, cantidad, precio_unitario: Number(p.precio_venta), nombre_producto: p.nombre };
        });
        const montos = calcularMontos(items, tipo);
        const propinaC = azar() < 0.35 ? Math.round(aC(montos.total) * 0.10) : 0;
        const cobrarC = aC(montos.total) + propinaC;
        const cliente = esCCF ? clientes[entero(1, 2)] : null;

        // Sofía anula algunas ventas (un patrón que el reporte de cajeros debe detectar)
        const anulada = indiceTurno === 1 && azar() < 0.012;

        const factura = await Factura.create({
          tipo,
          numero_correlativo: siguienteCorrelativo(tipo, fecha),
          fecha_emision: fecha,
          cliente_id: cliente ? cliente.id : null,
          nombre_cliente: cliente ? cliente.nombre : 'Consumidor Final',
          subtotal: montos.subtotal,
          iva_monto: montos.iva_monto,
          total: montos.total,
          propina: propinaC / 100,
          cajero_id: cajero.id,
          estado: anulada ? 'anulada' : 'emitida',
          motivo_anulacion: anulada ? 'Cliente desistió de la compra antes de recibirla' : null,
          anulada_por: anulada ? adminId : null,
          fecha_anulacion: anulada ? fecha : null,
        });
        await DetalleFactura.bulkCreate(montos.lineas.map((l) => ({
          ...l, factura_id: factura.id, costo_unitario: Number(costoProducto(l.producto_id).toFixed(4)),
        })));

        const r = azar();
        let metodo = 'efectivo';
        if (r > 0.55) metodo = r > 0.88 ? (r > 0.96 ? 'bitcoin' : 'chivo_wallet') : 'tarjeta';
        referencia += 1;
        await PagoFactura.create({
          factura_id: factura.id,
          turno_id: turno.id,
          metodo,
          monto: cobrarC / 100,
          referencia: metodo === 'efectivo' ? null : `${metodo === 'tarjeta' ? 'AUT' : 'TX'}${referencia}`,
          tarjeta_marca: metodo === 'tarjeta' ? (azar() < 0.6 ? 'Visa' : 'Mastercard') : null,
          tarjeta_ultimos4: metodo === 'tarjeta' ? String(entero(1000, 9999)) : null,
          titular_dui: metodo === 'tarjeta' ? dui(String(entero(10000000, 69999999))) : null,
        });
        if (!anulada) esperadoC[metodo] += cobrarC;
      }

      // Gasto menor ocasional en efectivo
      if (azar() < 0.2) {
        const montoC = entero(300, 800);
        await MovimientoCaja.create({ turno_id: turno.id, tipo: 'egreso', concepto: 'Compra de hielo y servilletas', monto: montoC / 100 });
        esperadoC.efectivo -= montoC;
      }

      // Cuadre: José casi siempre cuadra; Sofía tiene faltantes frecuentes
      const contadoC = { ...esperadoC };
      const probabilidadFaltante = indiceTurno === 1 ? 0.3 : 0.04;
      if (azar() < probabilidadFaltante) contadoC.efectivo -= entero(100, indiceTurno === 1 ? 800 : 200);
      const cuadre = { esperado: {}, contado: {}, diferencia: {} };
      for (const m of Object.keys(esperadoC)) {
        cuadre.esperado[m] = esperadoC[m] / 100;
        cuadre.contado[m] = contadoC[m] / 100;
        cuadre.diferencia[m] = (contadoC[m] - esperadoC[m]) / 100;
      }
      const cuadrado = contadoC.efectivo === esperadoC.efectivo;
      await turno.update({ cuadre, estado_cuadre: cuadrado ? 'cuadrado' : 'con_diferencia' });
      if (!cuadrado) {
        bitacora.push({
          fecha: turno.fecha_cierre, usuario_nombre: turno.cajero_nombre, accion: 'turno_cerrado_con_diferencia',
          entidad: 'turno', entidad_id: turno.id, nivel: 'alerta', detalle: { diferencia: cuadre.diferencia },
        });
      }
    }
  }

  // Compras: el café sube de precio en la última compra; la leche es más barata en otro proveedor
  const PLAN_COMPRAS = [
    { dias: 28, prov: 'cafe', cond: 'credito', items: [['cafe', 5000, 0.024]] },
    { dias: 26, prov: 'lacteos', cond: 'contado', items: [['leche', 20000, 0.0013], ['crema', 2000, 0.006]] },
    { dias: 24, prov: 'empaques', cond: 'credito', items: [['vaso16', 500, 0.10], ['vaso12', 300, 0.08], ['tapadera', 800, 0.03], ['vineta', 800, 0.02]] },
    { dias: 21, prov: 'lacteos2', cond: 'contado', items: [['leche', 20000, 0.0010], ['avena', 3000, 0.0028]] },
    { dias: 19, prov: 'abarrotes', cond: 'contado', items: [['p:Agua embotellada 600ml', 48, 0.40], ['p:Galletas de avena (paquete)', 24, 0.65], ['harina', 10000, 0.002]] },
    { dias: 16, prov: 'lacteos', cond: 'contado', items: [['leche', 20000, 0.0013]] },
    { dias: 14, prov: 'cafe', cond: 'credito', items: [['cafe', 5000, 0.025], ['p:Café molido 1 lb', 20, 5.00]] },
    { dias: 10, prov: 'lacteos', cond: 'credito', items: [['leche', 20000, 0.0013], ['crema', 2000, 0.0062]] },
    { dias: 7, prov: 'abarrotes', cond: 'contado', items: [['p:Jugo de naranja 350ml', 24, 0.80], ['azucar', 5000, 0.0015], ['mantequilla', 3000, 0.009]] },
    { dias: 3, prov: 'cafe', cond: 'credito', items: [['cafe', 5000, 0.030]] }, // alza de precio
  ];
  for (const [i, plan] of PLAN_COMPRAS.entries()) {
    const proveedor = proveedores[plan.prov];
    const fecha = fechaISO(diaRelativo(-plan.dias));
    let subtotalC = 0;
    const detalles = plan.items.map(([clave, cantidad, costo]) => {
      const esProducto = clave.startsWith('p:');
      const item = esProducto ? productos.find((p) => p.nombre === clave.slice(2)) : insumoPorClave[clave];
      const lineaC = Math.round(cantidad * costo * 100);
      subtotalC += lineaC;
      return {
        insumo_id: esProducto ? null : item.id,
        producto_id: esProducto ? item.id : null,
        nombre_insumo: item.nombre,
        cantidad,
        costo_unitario: costo,
        subtotal_linea: lineaC / 100,
      };
    });
    const ivaC = Math.round(subtotalC * 0.13);
    const compra = await Compra.create({
      proveedor_id: proveedor.id, numero_documento: `CCF-${String(5000 + i)}`, fecha_compra: fecha,
      condicion: plan.cond, aplica_iva: true, subtotal: subtotalC / 100, iva_monto: ivaC / 100, total: (subtotalC + ivaC) / 100,
    });
    await DetalleCompra.bulkCreate(detalles.map((d) => ({ ...d, compra_id: compra.id })));
    const dias = plan.cond === 'credito' ? proveedor.dias_credito : 0;
    const vence = fechaISO(diaRelativo(-plan.dias + dias));
    // La primera compra de café ya se pagó; la de empaques quedó vencida a propósito
    const pagadaCredito = plan.cond === 'credito' && plan.dias === 28;
    const cuenta = await CuentaPorPagar.create({
      compra_id: compra.id, proveedor_id: proveedor.id, monto_total: compra.total,
      saldo: plan.cond === 'contado' || pagadaCredito ? 0 : compra.total,
      fecha_emision: fecha, fecha_vencimiento: plan.prov === 'empaques' ? fechaISO(diaRelativo(-4)) : vence,
      estado: plan.cond === 'contado' || pagadaCredito ? 'pagada' : 'pendiente',
    });
    if (pagadaCredito) {
      await PagoProveedor.create({ cuenta_id: cuenta.id, monto: compra.total, metodo: 'transferencia', referencia: 'TRF-88213', fecha_pago: diaRelativo(-5) });
    }
  }

  // Planillas de las dos últimas quincenas cerradas
  const quincenas = [];
  const hoy = new Date();
  let anio = hoy.getFullYear();
  let mes = hoy.getMonth() + 1;
  let quincena = hoy.getDate() > 15 ? 1 : 2;
  if (quincena === 2) { mes -= 1; if (mes === 0) { mes = 12; anio -= 1; } }
  for (let i = 0; i < 2; i += 1) {
    quincenas.push({ anio, mes, quincena });
    if (quincena === 2) quincena = 1;
    else { quincena = 2; mes -= 1; if (mes === 0) { mes = 12; anio -= 1; } }
  }
  for (const q of quincenas) {
    const ultimoDia = new Date(q.anio, q.mes, 0).getDate();
    const inicio = `${q.anio}-${String(q.mes).padStart(2, '0')}-${q.quincena === 1 ? '01' : '16'}`;
    const fin = `${q.anio}-${String(q.mes).padStart(2, '0')}-${q.quincena === 1 ? '15' : String(ultimoDia)}`;
    const boletas = empleados.map((e) => ({ e, b: calcularBoletaQuincenal(e.salario_mensual) }));
    const suma = (campo) => boletas.reduce((a, { b }) => a + aC(b[campo]), 0) / 100;
    const planilla = await Planilla.create({
      anio: q.anio, mes: q.mes, quincena: q.quincena, fecha_inicio: inicio, fecha_fin: fin, estado: 'pagada',
      total_devengado: suma('devengado'), total_isss: suma('isss'), total_afp: suma('afp'), total_renta: suma('renta'),
      total_deducciones: suma('total_deducciones'), total_neto: suma('salario_neto'), fecha_pago: new Date(`${fin}T17:00:00`),
    });
    await DetallePlanilla.bulkCreate(boletas.map(({ e, b }) => ({
      planilla_id: planilla.id, empleado_id: e.id, nombre_empleado: `${e.nombre} ${e.apellido}`, cargo: e.cargo,
      salario_mensual: e.salario_mensual, dias_trabajados: q.quincena === 1 ? 15 : ultimoDia - 15,
      devengado: b.devengado, isss: b.isss, afp: b.afp, renta: b.renta,
      total_deducciones: b.total_deducciones, salario_neto: b.salario_neto,
    })));
  }

  // Mermas registradas
  const MERMAS = [
    { dias: 20, clave: 'leche', cantidad: 1500, motivo: 'Leche vencida' },
    { dias: 12, clave: 'vaso16', cantidad: 25, motivo: 'Vasos dañados en la entrega' },
    { dias: 5, clave: 'crema', cantidad: 400, motivo: 'Crema batida en mal estado' },
  ];
  for (const m of MERMAS) {
    const insumo = insumoPorClave[m.clave];
    const costo = Number(insumo.costo_unitario);
    await AjusteInventario.create({
      fecha: diaRelativo(-m.dias, 18), insumo_id: insumo.id, nombre_item: insumo.nombre, tipo: 'salida',
      stock_anterior: Number(insumo.stock_actual) + m.cantidad, stock_nuevo: Number(insumo.stock_actual),
      diferencia: -m.cantidad, costo_unitario: costo, valor: -Number((m.cantidad * costo).toFixed(2)),
      motivo: m.motivo, usuario_id: adminId,
    });
    bitacora.push({
      fecha: diaRelativo(-m.dias, 18), usuario_nombre: 'Ana Martínez', accion: 'ajuste_inventario', entidad: 'insumo',
      entidad_id: insumo.id, nivel: 'alerta', detalle: { item: insumo.nombre, motivo: m.motivo, valor: -Number((m.cantidad * costo).toFixed(2)) },
    });
  }

  await Bitacora.bulkCreate(bitacora);
  return Object.values(correlativos).reduce((a, b) => a + b, 0);
};

// ---------------- Ejecución ----------------
const seed = async () => {
  try {
    await sequelize.authenticate();
    console.log('Recreando tablas...');
    await sequelize.sync({ force: true });

    const insumosCreados = await Insumo.bulkCreate(INSUMOS.map(([, nombre, unidad, stock, minimo, costo]) => ({
      nombre, unidad_medida: unidad, stock_actual: stock, stock_minimo: minimo, costo_unitario: costo,
    })));
    const insumoPorClave = {};
    INSUMOS.forEach(([clave], i) => { insumoPorClave[clave] = insumosCreados[i]; });

    const productos = [];
    const costos = new Map();
    for (const p of ELABORADOS) {
      const producto = await Producto.create({
        nombre: p.nombre, categoria: p.categoria, tipo: 'elaborado', precio_venta: p.precio,
      });
      await Receta.bulkCreate(Object.entries(p.receta).map(([clave, cantidad]) => ({
        producto_id: producto.id, insumo_id: insumoPorClave[clave].id, cantidad,
      })));
      costos.set(producto.id, Object.entries(p.receta)
        .reduce((acc, [clave, cantidad]) => acc + cantidad * Number(insumoPorClave[clave].costo_unitario), 0));
      productos.push(Object.assign(producto, { peso: p.peso }));
    }
    for (const p of REVENTA) {
      const producto = await Producto.create({
        nombre: p.nombre, categoria: p.categoria, tipo: 'reventa',
        precio_venta: p.precio, stock_actual: p.stock, stock_minimo: p.minimo, costo_unitario: p.costo,
      });
      costos.set(producto.id, p.costo);
      productos.push(Object.assign(producto, { peso: p.peso }));
    }

    const clientes = await Cliente.bulkCreate(CLIENTES);
    const empleados = await Empleado.bulkCreate(EMPLEADOS);
    const proveedoresCreados = await Proveedor.bulkCreate(PROVEEDORES.map(({ clave: _c, ...p }) => p));
    const proveedores = Object.fromEntries(PROVEEDORES.map((p, i) => [p.clave, proveedoresCreados[i]]));

    const usuarios = [];
    for (const u of USUARIOS) {
      usuarios.push(await Usuario.create({
        nombre: u.nombre, email: u.email, rol: u.rol, password_hash: await hashPassword(u.password),
        empleado_id: u.empleado === null ? null : empleados[u.empleado].id,
      }));
    }

    console.log('Generando 30 días de historial de demostración...');
    const facturas = await generarHistorial({
      productos,
      costoProducto: (id) => costos.get(id),
      empleados,
      clientes,
      proveedores,
      insumoPorClave,
      adminId: usuarios[0].id,
    });

    console.log(`Listo: ${INSUMOS.length} insumos, ${ELABORADOS.length} productos elaborados, ${REVENTA.length} de reventa, `
      + `${CLIENTES.length} clientes, ${EMPLEADOS.length} empleados, ${PROVEEDORES.length} proveedores, `
      + `${USUARIOS.length} usuarios y ${facturas} facturas de historial.`);
    console.log('Usuarios de demostración:');
    USUARIOS.forEach((u) => console.log(`  ${u.rol.padEnd(13)} ${u.email.padEnd(28)} ${u.password}`));
    await sequelize.close();
    process.exit(0);
  } catch (error) {
    console.error('Error al cargar los datos iniciales:', error);
    process.exit(1);
  }
};

seed();