// Reportes financieros: estado de resultados, rentabilidad, proveedores, propinas,
// control de cajeros y recomendaciones para mejorar la ganancia.
// Solo accesibles para los roles propietario y administrador.
const { Op } = require('sequelize');
const {
  Factura, DetalleFactura, Producto, Receta, Insumo, Planilla, DetallePlanilla, Turno,
  MovimientoCaja, AjusteInventario, Compra, DetalleCompra, Proveedor, CuentaPorPagar, Empleado,
} = require('../models');
const { calcularAportesPatronales } = require('../utils/nominaCalculator');

const IVA_DIVISOR = 1.13;
// Margen bruto mínimo y objetivo por tipo: un producto de reventa (agua, galletas) deja
// menos margen que una bebida preparada, por eso no se le exige lo mismo.
const MARGENES = {
  elaborado: { minimo: 60, objetivo: 65 },
  reventa: { minimo: 30, objetivo: 40 },
};
const FECHA_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const r2 = (n) => Math.round(Number(n) * 100) / 100;
const pct = (parte, total) => (total ? r2((parte / total) * 100) : 0);

const fechaLocal = (d) => {
  const f = new Date(d);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
};

const sumarDias = (fechaStr, dias) => {
  const [y, m, d] = fechaStr.split('-').map(Number);
  return fechaLocal(new Date(y, m - 1, d + dias));
};

// Periodo por defecto: últimos 30 días incluyendo hoy
const leerPeriodo = (query) => {
  const hasta = FECHA_REGEX.test(query.hasta || '') ? query.hasta : fechaLocal(new Date());
  const desde = FECHA_REGEX.test(query.desde || '') ? query.desde : sumarDias(hasta, -29);
  if (desde > hasta) {
    const err = new Error('La fecha "desde" no puede ser mayor que "hasta"');
    err.status = 400;
    throw err;
  }
  return {
    desde,
    hasta,
    inicio: new Date(`${desde}T00:00:00`),
    fin: new Date(`${hasta}T23:59:59.999`),
    dias: Math.round((new Date(`${hasta}T00:00:00`) - new Date(`${desde}T00:00:00`)) / 86400000) + 1,
  };
};

// Venta neta (sin IVA) de una línea: en FCF el precio incluye IVA, en CCF ya viene neto
const netoLinea = (factura, detalle) => (factura.tipo === 'CCF'
  ? Number(detalle.subtotal_linea)
  : Number(detalle.subtotal_linea) / IVA_DIVISOR);

// Costo actual de producir una unidad (para evaluar precios hoy)
const costoActual = (producto) => (producto.tipo === 'reventa'
  ? Number(producto.costo_unitario || 0)
  : (producto.receta || []).reduce((acc, r) => acc + Number(r.cantidad) * Number(r.insumo?.costo_unitario || 0), 0));

// Precio sugerido (con IVA) para alcanzar el margen objetivo, redondeado a 5 centavos hacia arriba
const precioSugerido = (costo, objetivoPct) => Math.ceil(((costo / (1 - objetivoPct / 100)) * IVA_DIVISOR) * 20) / 20;

// ---------------- Carga de datos del periodo ----------------
const cargarVentas = (periodo) => Factura.findAll({
  where: { estado: 'emitida', fecha_emision: { [Op.between]: [periodo.inicio, periodo.fin] } },
  include: [{ model: DetalleFactura, as: 'detalles' }],
});

const calcularEstado = async (periodo) => {
  const [facturas, planillas, egresos, ajustes, turnos, compras] = await Promise.all([
    cargarVentas(periodo),
    Planilla.findAll({
      where: { estado: { [Op.ne]: 'anulada' }, fecha_fin: { [Op.between]: [periodo.desde, periodo.hasta] } },
      include: [{ model: DetallePlanilla, as: 'detalles' }],
    }),
    MovimientoCaja.findAll({
      where: { tipo: 'egreso' },
      include: [{ model: Turno, as: 'turno', where: { fecha_apertura: { [Op.between]: [periodo.inicio, periodo.fin] } } }],
    }),
    AjusteInventario.findAll({ where: { fecha: { [Op.between]: [periodo.inicio, periodo.fin] } } }),
    Turno.findAll({ where: { estado: 'cerrado', fecha_apertura: { [Op.between]: [periodo.inicio, periodo.fin] } } }),
    Compra.findAll({ where: { estado: 'registrada', fecha_compra: { [Op.between]: [periodo.desde, periodo.hasta] } } }),
  ]);

  // Serie diaria inicializada en cero para que la gráfica no tenga huecos
  const serie = new Map();
  for (let i = 0; i < periodo.dias; i += 1) {
    const fecha = sumarDias(periodo.desde, i);
    serie.set(fecha, { fecha, ventas_netas: 0, costo_ventas: 0, utilidad_bruta: 0, gastos: 0, utilidad: 0, facturas: 0 });
  }
  const dia = (fecha) => serie.get(fechaLocal(fecha));

  let ventasBrutas = 0;
  let ventasNetas = 0;
  let ivaDebito = 0;
  let costoVentas = 0;
  let propinas = 0;
  for (const f of facturas) {
    ventasBrutas += Number(f.total);
    ventasNetas += Number(f.subtotal);
    ivaDebito += Number(f.iva_monto);
    propinas += Number(f.propina || 0);
    const costo = f.detalles.reduce((acc, d) => acc + Number(d.costo_unitario) * d.cantidad, 0);
    costoVentas += costo;
    const d = dia(f.fecha_emision);
    if (d) {
      d.ventas_netas += Number(f.subtotal);
      d.costo_ventas += costo;
      d.facturas += 1;
    }
  }

  let salarios = 0;
  let patronal = 0;
  for (const p of planillas) {
    for (const det of p.detalles) {
      salarios += Number(det.devengado);
      patronal += calcularAportesPatronales(det.devengado).total;
    }
  }

  let gastosCaja = 0;
  for (const m of egresos) {
    gastosCaja += Number(m.monto);
    const d = dia(m.turno.fecha_apertura);
    if (d) d.gastos += Number(m.monto);
  }

  // Mermas: solo las disminuciones de stock son pérdida (las entradas manuales no son ingreso)
  let mermas = 0;
  for (const a of ajustes) {
    if (Number(a.valor) < 0) {
      mermas += -Number(a.valor);
      const d = dia(a.fecha);
      if (d) d.gastos += -Number(a.valor);
    }
  }

  let faltantes = 0;
  let sobrantes = 0;
  for (const t of turnos) {
    const dif = Object.values(t.cuadre?.diferencia || {}).reduce((a, b) => a + Number(b), 0);
    if (dif < 0) faltantes += -dif;
    else sobrantes += dif;
    const d = dia(t.fecha_apertura);
    if (d) d.gastos += -dif;
  }

  const ivaCredito = compras.reduce((acc, c) => acc + Number(c.iva_monto), 0);
  const totalCompras = compras.reduce((acc, c) => acc + Number(c.total), 0);

  const utilidadBruta = ventasNetas - costoVentas;
  const totalGastos = salarios + patronal + gastosCaja + mermas + faltantes - sobrantes;
  const utilidadNeta = utilidadBruta - totalGastos;

  // La planilla no cae en un día puntual: se reparte por igual entre los días del periodo
  const planillaDiaria = (salarios + patronal) / periodo.dias;
  for (const d of serie.values()) {
    d.utilidad_bruta = r2(d.ventas_netas - d.costo_ventas);
    d.gastos = r2(d.gastos + planillaDiaria);
    d.utilidad = r2(d.utilidad_bruta - d.gastos);
    d.ventas_netas = r2(d.ventas_netas);
    d.costo_ventas = r2(d.costo_ventas);
  }

  return {
    periodo: { desde: periodo.desde, hasta: periodo.hasta, dias: periodo.dias },
    ingresos: {
      ventas_brutas: r2(ventasBrutas),
      iva_debito: r2(ivaDebito),
      ventas_netas: r2(ventasNetas),
      facturas: facturas.length,
      ticket_promedio: facturas.length ? r2(ventasBrutas / facturas.length) : 0,
    },
    costo_ventas: r2(costoVentas),
    utilidad_bruta: r2(utilidadBruta),
    margen_bruto_pct: pct(utilidadBruta, ventasNetas),
    gastos: {
      salarios: r2(salarios),
      aportes_patronales: r2(patronal),
      gastos_caja: r2(gastosCaja),
      mermas_inventario: r2(mermas),
      faltantes_caja: r2(faltantes),
      sobrantes_caja: r2(sobrantes),
      total: r2(totalGastos),
    },
    utilidad_neta: r2(utilidadNeta),
    margen_neto_pct: pct(utilidadNeta, ventasNetas),
    propinas: r2(propinas), // no es ingreso del negocio: pertenece al personal
    compras: { total: r2(totalCompras), iva_credito: r2(ivaCredito) },
    // IVA a pagar al Ministerio de Hacienda = débito fiscal (ventas) − crédito fiscal (compras)
    iva_por_pagar: r2(ivaDebito - ivaCredito),
    serie_diaria: [...serie.values()],
    facturas,
  };
};

const responder = (fn) => async (req, res, next) => {
  try {
    const periodo = leerPeriodo(req.query);
    return res.json(await fn(periodo, req));
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    return next(error);
  }
};

// GET /api/reportes/estado-resultados?desde=&hasta=
const estadoResultados = responder(async (periodo) => {
  const { facturas: _omitidas, ...estado } = await calcularEstado(periodo);
  return estado;
});

// ---------------- Rentabilidad por producto ----------------
const calcularProductos = async (periodo) => {
  const [facturas, productos] = await Promise.all([
    cargarVentas(periodo),
    Producto.findAll({ include: [{ model: Receta, as: 'receta', include: [{ model: Insumo, as: 'insumo' }] }] }),
  ]);

  const porProducto = new Map(productos.map((p) => {
    const costo = costoActual(p);
    const precioNeto = Number(p.precio_venta) / IVA_DIVISOR;
    return [p.id, {
      producto_id: p.id,
      nombre: p.nombre,
      tipo: p.tipo,
      categoria: p.categoria,
      es_activo: p.es_activo,
      precio_actual: Number(p.precio_venta),
      costo_actual: r2(costo),
      margen_actual_pct: pct(precioNeto - costo, precioNeto),
      unidades: 0,
      ventas_netas: 0,
      costo: 0,
      utilidad: 0,
      margen_pct: 0,
    }];
  }));

  for (const f of facturas) {
    for (const d of f.detalles) {
      const p = porProducto.get(d.producto_id);
      if (!p) continue;
      p.unidades += d.cantidad;
      p.ventas_netas += netoLinea(f, d);
      p.costo += Number(d.costo_unitario) * d.cantidad;
    }
  }

  return [...porProducto.values()].map((p) => ({
    ...p,
    ventas_netas: r2(p.ventas_netas),
    costo: r2(p.costo),
    utilidad: r2(p.ventas_netas - p.costo),
    margen_pct: pct(p.ventas_netas - p.costo, p.ventas_netas),
  })).sort((a, b) => b.utilidad - a.utilidad);
};

// GET /api/reportes/productos?desde=&hasta=
const rentabilidadProductos = responder(calcularProductos);

// ---------------- Proveedores: gasto y comparación de precios ----------------
const calcularProveedores = async (periodo) => {
  const hace90 = sumarDias(periodo.hasta, -89);
  const [detalles, cuentas] = await Promise.all([
    DetalleCompra.findAll({
      include: [{
        model: Compra,
        as: 'compra',
        where: { estado: 'registrada', fecha_compra: { [Op.between]: [hace90 < periodo.desde ? hace90 : periodo.desde, periodo.hasta] } },
        include: [{ model: Proveedor, as: 'proveedor', attributes: ['id', 'nombre', 'es_activo'] }],
      }],
    }),
    CuentaPorPagar.findAll({ where: { estado: ['pendiente', 'parcial'] } }),
  ]);

  const hoy = fechaLocal(new Date());
  const proveedores = new Map();
  const items = new Map(); // ítem -> { proveedores: Map(prov -> {cantidad, monto, ultimo}) }

  for (const d of detalles) {
    const prov = d.compra.proveedor;
    const enPeriodo = d.compra.fecha_compra >= periodo.desde;
    const p = proveedores.get(prov.id) || {
      proveedor_id: prov.id, proveedor: prov.nombre, es_activo: prov.es_activo, compras: new Set(), total_sin_iva: 0, saldo: 0, vencido: 0,
    };
    if (enPeriodo) {
      p.compras.add(d.compra_id);
      p.total_sin_iva += Number(d.subtotal_linea);
    }
    proveedores.set(prov.id, p);

    const claveItem = d.insumo_id ? `i${d.insumo_id}` : `p${d.producto_id}`;
    const item = items.get(claveItem) || { item: d.nombre_insumo, por_proveedor: new Map() };
    const pp = item.por_proveedor.get(prov.id) || { proveedor: prov.nombre, cantidad: 0, monto: 0, ultimo_costo: 0, ultima_fecha: '' };
    pp.cantidad += Number(d.cantidad);
    pp.monto += Number(d.cantidad) * Number(d.costo_unitario);
    if (d.compra.fecha_compra >= pp.ultima_fecha) {
      pp.ultima_fecha = d.compra.fecha_compra;
      pp.ultimo_costo = Number(d.costo_unitario);
    }
    item.por_proveedor.set(prov.id, pp);
    items.set(claveItem, item);
  }

  for (const c of cuentas) {
    const p = proveedores.get(c.proveedor_id);
    if (!p) continue;
    p.saldo += Number(c.saldo);
    if (c.fecha_vencimiento < hoy) p.vencido += Number(c.saldo);
  }

  // Para cada ítem comprado a más de un proveedor: precio promedio, el más barato y el ahorro posible
  const comparacion = [];
  for (const item of items.values()) {
    const lista = [...item.por_proveedor.values()].map((pp) => ({
      proveedor: pp.proveedor,
      costo_promedio: Number((pp.monto / pp.cantidad).toFixed(4)),
      ultimo_costo: pp.ultimo_costo,
      cantidad: pp.cantidad,
    }));
    if (lista.length < 2) continue;
    const mejor = lista.reduce((a, b) => (b.costo_promedio < a.costo_promedio ? b : a));
    const ahorro = lista.reduce((acc, l) => acc + (l.costo_promedio - mejor.costo_promedio) * l.cantidad, 0);
    comparacion.push({
      item: item.item,
      mejor_proveedor: mejor.proveedor,
      mejor_costo: mejor.costo_promedio,
      proveedores: lista.sort((a, b) => a.costo_promedio - b.costo_promedio),
      ahorro_potencial_90d: r2(ahorro),
    });
  }

  return {
    proveedores: [...proveedores.values()]
      .map((p) => ({ ...p, compras: p.compras.size, total_sin_iva: r2(p.total_sin_iva), saldo: r2(p.saldo), vencido: r2(p.vencido) }))
      .sort((a, b) => b.total_sin_iva - a.total_sin_iva),
    comparacion_precios: comparacion.sort((a, b) => b.ahorro_potencial_90d - a.ahorro_potencial_90d),
  };
};

// GET /api/reportes/proveedores?desde=&hasta=
const analisisProveedores = responder(calcularProveedores);

// ---------------- Control de cajeros (prevención de robo) ----------------
const calcularCajeros = async (periodo) => {
  const [turnos, anuladas, empleados] = await Promise.all([
    Turno.findAll({ where: { fecha_apertura: { [Op.between]: [periodo.inicio, periodo.fin] } } }),
    Factura.findAll({ where: { estado: 'anulada', fecha_emision: { [Op.between]: [periodo.inicio, periodo.fin] } } }),
    Empleado.findAll({ where: { cargo: ['cajero', 'gerente'] } }),
  ]);

  const cajeros = new Map(empleados.map((e) => [e.id, {
    cajero_id: e.id, cajero: `${e.nombre} ${e.apellido}`, turnos: 0, turnos_con_diferencia: 0,
    faltante: 0, sobrante: 0, anulaciones: 0, monto_anulado: 0,
  }]));

  for (const t of turnos) {
    const c = cajeros.get(t.cajero_id);
    if (!c) continue;
    c.turnos += 1;
    if (t.estado_cuadre === 'con_diferencia') c.turnos_con_diferencia += 1;
    for (const dif of Object.values(t.cuadre?.diferencia || {})) {
      if (dif < 0) c.faltante += -dif;
      else c.sobrante += Number(dif);
    }
  }
  for (const f of anuladas) {
    const c = cajeros.get(f.cajero_id);
    if (!c) continue;
    c.anulaciones += 1;
    c.monto_anulado += Number(f.total);
  }

  return [...cajeros.values()]
    .filter((c) => c.turnos > 0 || c.anulaciones > 0)
    .map((c) => {
      let riesgo = 'bajo';
      if (c.faltante > 10 || c.anulaciones > 3 || c.turnos_con_diferencia >= 3) riesgo = 'alto';
      else if (c.faltante > 0 || c.anulaciones > 0) riesgo = 'medio';
      return { ...c, faltante: r2(c.faltante), sobrante: r2(c.sobrante), monto_anulado: r2(c.monto_anulado), riesgo };
    })
    .sort((a, b) => b.faltante - a.faltante);
};

// GET /api/reportes/cajeros?desde=&hasta=
const controlCajeros = responder(calcularCajeros);

// ---------------- Propinas ----------------
// GET /api/reportes/propinas?desde=&hasta=
const reportePropinas = responder(async (periodo) => {
  const [facturas, personal] = await Promise.all([
    Factura.findAll({
      where: { estado: 'emitida', propina: { [Op.gt]: 0 }, fecha_emision: { [Op.between]: [periodo.inicio, periodo.fin] } },
    }),
    Empleado.findAll({ where: { es_activo: true, cargo: ['barista', 'cajero'] }, order: [['apellido', 'ASC']] }),
  ]);

  const total = facturas.reduce((acc, f) => acc + Number(f.propina), 0);
  const porDia = new Map();
  for (const f of facturas) {
    const fecha = fechaLocal(f.fecha_emision);
    porDia.set(fecha, (porDia.get(fecha) || 0) + Number(f.propina));
  }

  // Reparto sugerido en partes iguales entre baristas y cajeros activos (al centavo)
  const totalC = Math.round(total * 100);
  const base = personal.length ? Math.floor(totalC / personal.length) : 0;
  const residuo = personal.length ? totalC - base * personal.length : 0;

  return {
    periodo: { desde: periodo.desde, hasta: periodo.hasta },
    total: r2(total),
    facturas_con_propina: facturas.length,
    promedio_por_factura: facturas.length ? r2(total / facturas.length) : 0,
    por_dia: [...porDia.entries()].sort().map(([fecha, monto]) => ({ fecha, monto: r2(monto) })),
    reparto_sugerido: personal.map((e, i) => ({
      empleado_id: e.id,
      empleado: `${e.nombre} ${e.apellido}`,
      cargo: e.cargo,
      monto: (base + (i < residuo ? 1 : 0)) / 100,
    })),
  };
});

// ---------------- Recomendaciones ----------------
// GET /api/reportes/recomendaciones?desde=&hasta=
const recomendaciones = responder(async (periodo) => {
  const [estado, productos, proveedores, cajeros, bajoMinimo, vencidas] = await Promise.all([
    calcularEstado(periodo),
    calcularProductos(periodo),
    calcularProveedores(periodo),
    calcularCajeros(periodo),
    Insumo.count({ where: { es_activo: true, stock_actual: { [Op.lte]: Insumo.sequelize.col('stock_minimo') } } }),
    CuentaPorPagar.findAll({ where: { estado: ['pendiente', 'parcial'], fecha_vencimiento: { [Op.lt]: fechaLocal(new Date()) } } }),
  ]);

  const lista = [];
  const factorMensual = 30 / periodo.dias; // proyecta el impacto a un mes

  if (estado.utilidad_neta < 0) {
    lista.push({
      tipo: 'resultado', prioridad: 'alta', titulo: 'El negocio está perdiendo dinero en el periodo',
      detalle: `Pérdida neta de $${Math.abs(estado.utilidad_neta).toFixed(2)}. Revise primero los productos de bajo margen y los gastos.`,
      impacto_mensual: null,
    });
  }

  // 1) Precios: productos activos con margen actual por debajo del mínimo
  for (const p of productos.filter((x) => x.es_activo && x.costo_actual > 0 && x.margen_actual_pct < MARGENES[x.tipo].minimo)) {
    const { minimo, objetivo } = MARGENES[p.tipo];
    const sugerido = precioSugerido(p.costo_actual, objetivo);
    const impacto = ((sugerido - p.precio_actual) / IVA_DIVISOR) * p.unidades * factorMensual;
    lista.push({
      tipo: 'precio', prioridad: p.margen_actual_pct < minimo - 10 ? 'alta' : 'media',
      titulo: `Subir el precio de ${p.nombre}`,
      detalle: `Margen actual ${p.margen_actual_pct}% (costo $${p.costo_actual.toFixed(2)}). `
        + `A $${sugerido.toFixed(2)} alcanzaría ${objetivo}% de margen`
        + `${sugerido > p.precio_actual * 1.25 ? '; como el alza es grande, considere también reducir el costo de la receta o cambiar de proveedor.' : '.'}`,
      impacto_mensual: r2(impacto),
    });
  }

  // 2) Proveedores: ahorro por comprar al más barato
  for (const c of proveedores.comparacion_precios.filter((x) => x.ahorro_potencial_90d >= 3).slice(0, 5)) {
    lista.push({
      tipo: 'proveedor', prioridad: c.ahorro_potencial_90d >= 15 ? 'alta' : 'media',
      titulo: `Comprar ${c.item} a ${c.mejor_proveedor}`,
      detalle: `Es el proveedor más barato ($${c.mejor_costo} por unidad). En los últimos 90 días se habría ahorrado $${c.ahorro_potencial_90d.toFixed(2)}.`,
      impacto_mensual: r2(c.ahorro_potencial_90d / 3),
    });
  }

  // 3) Productos estrella y productos sin ventas
  const vendidos = productos.filter((p) => p.unidades > 0);
  if (vendidos.length >= 3) {
    const top = vendidos.slice(0, 3).map((p) => p.nombre).join(', ');
    lista.push({
      tipo: 'ventas', prioridad: 'baja', titulo: 'Impulsar los productos que más ganancia dejan',
      detalle: `${top} generan la mayor utilidad. Destáquelos en el menú y en combos.`, impacto_mensual: null,
    });
  }
  const sinVentas = productos.filter((p) => p.es_activo && p.unidades === 0);
  if (sinVentas.length > 0) {
    lista.push({
      tipo: 'menu', prioridad: 'baja', titulo: `${sinVentas.length} producto(s) sin ventas en el periodo`,
      detalle: `${sinVentas.slice(0, 5).map((p) => p.nombre).join(', ')}. Considere promocionarlos o retirarlos del menú.`,
      impacto_mensual: null,
    });
  }

  // 4) Venta cruzada: pocas órdenes incluyen panadería
  const conPanaderia = estado.facturas.filter((f) => f.detalles.some((d) => {
    const prod = productos.find((p) => p.producto_id === d.producto_id);
    return prod && prod.categoria === 'Panadería';
  })).length;
  const tasaPan = pct(conPanaderia, estado.facturas.length);
  if (estado.facturas.length >= 20 && tasaPan < 30) {
    lista.push({
      tipo: 'ventas', prioridad: 'media', titulo: 'Ofrecer combo bebida + panadería',
      detalle: `Solo ${tasaPan}% de las órdenes incluye panadería. Un combo puede subir el ticket promedio ($${estado.ingresos.ticket_promedio.toFixed(2)}).`,
      impacto_mensual: null,
    });
  }

  // 5) Control interno: cajeros con faltantes o muchas anulaciones
  for (const c of cajeros.filter((x) => x.riesgo !== 'bajo')) {
    lista.push({
      tipo: 'control', prioridad: c.riesgo === 'alto' ? 'alta' : 'media',
      titulo: `Revisar los cierres de ${c.cajero}`,
      detalle: `${c.turnos_con_diferencia} turno(s) con diferencia, faltante acumulado $${c.faltante.toFixed(2)}, ${c.anulaciones} anulación(es).`,
      impacto_mensual: r2(c.faltante * factorMensual),
    });
  }

  // 6) Mermas altas
  if (estado.costo_ventas > 0 && estado.gastos.mermas_inventario > estado.costo_ventas * 0.02) {
    lista.push({
      tipo: 'inventario', prioridad: 'media', titulo: 'Las mermas de inventario son altas',
      detalle: `$${estado.gastos.mermas_inventario.toFixed(2)} en pérdidas (${pct(estado.gastos.mermas_inventario, estado.costo_ventas)}% del costo de ventas). Revise almacenamiento y porciones.`,
      impacto_mensual: r2(estado.gastos.mermas_inventario * factorMensual),
    });
  }

  // 7) Cuentas por pagar vencidas y stock bajo
  if (vencidas.length > 0) {
    const monto = vencidas.reduce((a, c) => a + Number(c.saldo), 0);
    lista.push({
      tipo: 'proveedor', prioridad: 'media', titulo: 'Hay cuentas por pagar vencidas',
      detalle: `${vencidas.length} cuenta(s) por $${monto.toFixed(2)}. Pagar a tiempo protege el crédito y los precios con los proveedores.`,
      impacto_mensual: null,
    });
  }
  if (bajoMinimo > 0) {
    lista.push({
      tipo: 'inventario', prioridad: 'media', titulo: `${bajoMinimo} insumo(s) bajo el stock mínimo`,
      detalle: 'Si se agotan se pierden ventas. Registre la compra en el módulo de Compras.', impacto_mensual: null,
    });
  }

  const orden = { alta: 0, media: 1, baja: 2 };
  return {
    periodo: { desde: periodo.desde, hasta: periodo.hasta },
    resumen: {
      utilidad_neta: estado.utilidad_neta,
      margen_neto_pct: estado.margen_neto_pct,
      impacto_mensual_total: r2(lista.reduce((a, x) => a + (x.impacto_mensual > 0 ? x.impacto_mensual : 0), 0)),
    },
    recomendaciones: lista.sort((a, b) => orden[a.prioridad] - orden[b.prioridad] || (b.impacto_mensual || 0) - (a.impacto_mensual || 0)),
  };
});

module.exports = {
  estadoResultados,
  rentabilidadProductos,
  analisisProveedores,
  recomendaciones,
  reportePropinas,
  controlCajeros,
};
