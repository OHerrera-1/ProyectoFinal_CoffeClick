const { Op } = require('sequelize');
const { sequelize } = require('../config/database');
const {
  Proveedor, Insumo, Producto, Compra, DetalleCompra, CuentaPorPagar, PagoProveedor,
} = require('../models');
const { registrarBitacora } = require('../utils/bitacora');

const IVA_PCT = 13;
const METODOS_PAGO = ['efectivo', 'transferencia', 'cheque', 'tarjeta'];
// Si el costo de compra sube más que este porcentaje sobre el costo promedio, se alerta
const ALERTA_ALZA_PCT = 10;

// Dinero en centavos enteros para evitar errores de decimales
const aCentavos = (v) => Math.round(Number(v) * 100);
const aDolares = (c) => c / 100;

const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const sumarDias = (fechaStr, dias) => {
  const [y, m, d] = fechaStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + dias)).toISOString().slice(0, 10);
};

const FECHA_REGEX = /^\d{4}-\d{2}-\d{2}$/;

// Clave única por línea: un insumo o un producto de reventa
const claveItem = (it) => (it.insumo_id ? `i${Number(it.insumo_id)}` : `p${Number(it.producto_id)}`);

// Mejor costo pagado a OTRO proveedor por el mismo ítem en los últimos 90 días
const mejorPrecioOtroProveedor = async (item, proveedorId, transaction) => {
  const detalles = await DetalleCompra.findAll({
    where: item.insumo_id ? { insumo_id: item.insumo_id } : { producto_id: item.producto_id },
    include: [{
      model: Compra,
      as: 'compra',
      where: { estado: 'registrada', proveedor_id: { [Op.ne]: proveedorId }, fecha_compra: { [Op.gte]: sumarDias(hoy(), -90) } },
      include: [{ model: Proveedor, as: 'proveedor', attributes: ['id', 'nombre'] }],
    }],
    order: [['costo_unitario', 'ASC']],
    limit: 1,
    transaction,
  });
  if (detalles.length === 0) return null;
  return { proveedor: detalles[0].compra.proveedor.nombre, costo_unitario: Number(detalles[0].costo_unitario) };
};

// POST /api/compras
// {
//   proveedor_id, numero_documento, fecha_compra?, condicion: 'contado'|'credito',
//   dias_credito?, aplica_iva?: true,
//   items: [{ insumo_id | producto_id, cantidad, costo_unitario }]
//   (insumos en su unidad de medida; productos de reventa por unidad; costo SIN IVA)
// }
const registrarCompra = async (req, res, next) => {
  const {
    proveedor_id: proveedorId, numero_documento: numeroDocumento, fecha_compra: fechaCompra, condicion,
    dias_credito: diasCredito, aplica_iva: aplicaIva, items, observaciones,
  } = req.body;

  if (!proveedorId || !numeroDocumento || !condicion) {
    return res.status(400).json({ error: 'proveedor_id, numero_documento y condicion son requeridos' });
  }
  if (!['contado', 'credito'].includes(condicion)) {
    return res.status(400).json({ error: 'condicion debe ser contado o credito' });
  }
  if (fechaCompra && !FECHA_REGEX.test(fechaCompra)) {
    return res.status(400).json({ error: 'fecha_compra debe tener el formato AAAA-MM-DD' });
  }
  if (fechaCompra && fechaCompra > hoy()) {
    return res.status(400).json({ error: 'La fecha de compra no puede ser futura' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Se requiere al menos un ítem' });
  }
  for (const it of items) {
    const cantidad = Number(it.cantidad);
    const costo = Number(it.costo_unitario);
    const tieneInsumo = Number.isInteger(Number(it.insumo_id)) && Number(it.insumo_id) > 0;
    const tieneProducto = Number.isInteger(Number(it.producto_id)) && Number(it.producto_id) > 0;
    if (tieneInsumo === tieneProducto) {
      return res.status(400).json({ error: 'Cada ítem requiere un insumo_id o un producto_id (solo uno)' });
    }
    if (!Number.isFinite(cantidad) || cantidad <= 0) {
      return res.status(400).json({ error: 'La cantidad de cada ítem debe ser mayor a 0' });
    }
    if (!Number.isFinite(costo) || costo <= 0) {
      return res.status(400).json({ error: 'El costo_unitario debe ser mayor a 0' });
    }
  }
  const claves = items.map(claveItem);
  if (new Set(claves).size !== claves.length) {
    return res.status(400).json({ error: 'Hay ítems repetidos en la compra; unifíquelos en una sola línea' });
  }

  const transaction = await sequelize.transaction();
  try {
    const proveedor = await Proveedor.findByPk(proveedorId, { transaction });
    if (!proveedor || !proveedor.es_activo) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Proveedor no encontrado o inactivo' });
    }

    const duplicada = await Compra.findOne({
      where: { proveedor_id: proveedorId, numero_documento: numeroDocumento, estado: 'registrada' },
      transaction,
    });
    if (duplicada) {
      await transaction.rollback();
      return res.status(409).json({
        error: `Ya se registró el documento ${numeroDocumento} de este proveedor (compra ${duplicada.id})`,
      });
    }

    const idsInsumos = items.filter((i) => i.insumo_id).map((i) => Number(i.insumo_id));
    const idsProductos = items.filter((i) => i.producto_id).map((i) => Number(i.producto_id));
    const insumos = idsInsumos.length
      ? await Insumo.findAll({ where: { id: idsInsumos, es_activo: true }, transaction, lock: transaction.LOCK.UPDATE })
      : [];
    const productos = idsProductos.length
      ? await Producto.findAll({ where: { id: idsProductos, es_activo: true, tipo: 'reventa' }, transaction, lock: transaction.LOCK.UPDATE })
      : [];
    if (insumos.length !== idsInsumos.length || productos.length !== idsProductos.length) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Uno o más ítems no existen, están inactivos o no son de reventa' });
    }

    const mapa = new Map([
      ...insumos.map((i) => [`i${i.id}`, i]),
      ...productos.map((p) => [`p${p.id}`, p]),
    ]);

    // Líneas, subtotal e IVA (crédito fiscal) en centavos
    let subtotalC = 0;
    const lineas = items.map((it) => {
      const cantidad = Number(it.cantidad);
      const costo = Number(it.costo_unitario);
      const subtotalLineaC = Math.round(cantidad * costo * 100);
      subtotalC += subtotalLineaC;
      return { clave: claveItem(it), cantidad, costo, subtotalLineaC };
    });

    const llevaIva = aplicaIva !== false;
    const ivaC = llevaIva ? Math.round((subtotalC * IVA_PCT) / 100) : 0;
    const totalC = subtotalC + ivaC;

    const fecha = fechaCompra || hoy();
    const compra = await Compra.create({
      proveedor_id: proveedorId,
      numero_documento: numeroDocumento,
      fecha_compra: fecha,
      condicion,
      aplica_iva: llevaIva,
      subtotal: aDolares(subtotalC),
      iva_monto: aDolares(ivaC),
      total: aDolares(totalC),
      observaciones,
    }, { transaction });

    // Suma al inventario, recalcula el costo por promedio ponderado y detecta alzas de precio
    const detalles = [];
    const alertasCosto = [];
    for (const l of lineas) {
      const item = mapa.get(l.clave);
      const esInsumo = l.clave.startsWith('i');
      const stock = Number(item.stock_actual || 0);
      const costoActual = Number(item.costo_unitario || 0);

      if (costoActual > 0 && l.costo > costoActual * (1 + ALERTA_ALZA_PCT / 100)) {
        const alza = ((l.costo - costoActual) / costoActual) * 100;
        const alternativa = await mejorPrecioOtroProveedor(
          esInsumo ? { insumo_id: item.id } : { producto_id: item.id }, proveedorId, transaction
        );
        alertasCosto.push({
          item: item.nombre,
          costo_promedio: Number(costoActual.toFixed(4)),
          costo_compra: l.costo,
          alza_pct: Number(alza.toFixed(1)),
          mejor_alternativa: alternativa && alternativa.costo_unitario < l.costo ? alternativa : null,
        });
      }

      const nuevoStock = stock + l.cantidad;
      const nuevoCosto = stock <= 0 ? l.costo : (stock * costoActual + l.cantidad * l.costo) / nuevoStock;
      await item.update({
        stock_actual: Number(nuevoStock.toFixed(3)),
        costo_unitario: Number(nuevoCosto.toFixed(4)),
      }, { transaction });

      detalles.push({
        compra_id: compra.id,
        insumo_id: esInsumo ? item.id : null,
        producto_id: esInsumo ? null : item.id,
        nombre_insumo: item.nombre,
        cantidad: l.cantidad,
        costo_unitario: l.costo,
        subtotal_linea: aDolares(l.subtotalLineaC),
      });
    }
    await DetalleCompra.bulkCreate(detalles, { transaction });

    // Cuenta por pagar: si es contado nace pagada; si es crédito, con saldo y vencimiento
    let dias = 0;
    if (condicion === 'credito') {
      dias = Number.isInteger(Number(diasCredito)) && Number(diasCredito) >= 0 ? Number(diasCredito) : proveedor.dias_credito;
    }
    await CuentaPorPagar.create({
      compra_id: compra.id,
      proveedor_id: proveedorId,
      monto_total: aDolares(totalC),
      saldo: condicion === 'contado' ? 0 : aDolares(totalC),
      fecha_emision: fecha,
      fecha_vencimiento: sumarDias(fecha, dias),
      estado: condicion === 'contado' ? 'pagada' : 'pendiente',
    }, { transaction });

    await registrarBitacora(req, 'compra_registrada', {
      entidad: 'compra', entidad_id: compra.id, transaction, nivel: alertasCosto.length ? 'alerta' : 'info',
      detalle: { proveedor: proveedor.nombre, documento: numeroDocumento, total: aDolares(totalC), alertas_costo: alertasCosto.length },
    });

    await transaction.commit();

    const completa = await Compra.findByPk(compra.id, {
      include: [
        { model: DetalleCompra, as: 'detalles' },
        { model: Proveedor, as: 'proveedor' },
        { model: CuentaPorPagar, as: 'cuenta' },
      ],
    });
    return res.status(201).json({ ...completa.toJSON(), alertas_costo: alertasCosto });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    next(error);
  }
};

// GET /api/compras?proveedor_id=&desde=&hasta=&estado=
const obtenerCompras = async (req, res, next) => {
  try {
    const { proveedor_id, desde, hasta, estado } = req.query;
    const where = {};
    if (proveedor_id) where.proveedor_id = proveedor_id;
    if (estado) where.estado = estado;
    if (desde || hasta) {
      where.fecha_compra = {};
      if (desde) where.fecha_compra[Op.gte] = desde;
      if (hasta) where.fecha_compra[Op.lte] = hasta;
    }

    const compras = await Compra.findAll({
      where,
      include: [{ model: Proveedor, as: 'proveedor', attributes: ['id', 'nombre'] }],
      order: [['fecha_compra', 'DESC'], ['id', 'DESC']],
    });
    return res.json(compras);
  } catch (error) {
    next(error);
  }
};

const obtenerCompra = async (req, res, next) => {
  try {
    const compra = await Compra.findByPk(req.params.id, {
      include: [
        { model: DetalleCompra, as: 'detalles' },
        { model: Proveedor, as: 'proveedor' },
        {
          model: CuentaPorPagar,
          as: 'cuenta',
          include: [{ model: PagoProveedor, as: 'pagos' }],
        },
      ],
    });
    if (!compra) return res.status(404).json({ error: 'Compra no encontrada' });
    return res.json(compra);
  } catch (error) {
    next(error);
  }
};


// PATCH /api/compras/:id/anular  -> revierte el stock que sumó la compra
const anularCompra = async (req, res, next) => {
  const transaction = await sequelize.transaction();
  try {
    const compra = await Compra.findByPk(req.params.id, {
      include: [
        { model: DetalleCompra, as: 'detalles' },
        { model: CuentaPorPagar, as: 'cuenta', include: [{ model: PagoProveedor, as: 'pagos' }] },
      ],
      transaction,
    });
    if (!compra) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Compra no encontrada' });
    }
    if (compra.estado === 'anulada') {
      await transaction.rollback();
      return res.status(400).json({ error: 'La compra ya está anulada' });
    }

    // Una compra a crédito con abonos no se puede anular
    if (compra.condicion === 'credito' && compra.cuenta && compra.cuenta.pagos.length > 0) {
      await transaction.rollback();
      return res.status(400).json({ error: 'No se puede anular: la cuenta por pagar ya tiene pagos registrados' });
    }

    const idsInsumos = compra.detalles.filter((d) => d.insumo_id).map((d) => d.insumo_id);
    const idsProductos = compra.detalles.filter((d) => d.producto_id).map((d) => d.producto_id);
    const insumos = await Insumo.findAll({ where: { id: idsInsumos }, transaction, lock: transaction.LOCK.UPDATE });
    const productos = await Producto.findAll({ where: { id: idsProductos }, transaction, lock: transaction.LOCK.UPDATE });
    const mapa = new Map([
      ...insumos.map((i) => [`i${i.id}`, i]),
      ...productos.map((p) => [`p${p.id}`, p]),
    ]);
    const itemDe = (d) => mapa.get(d.insumo_id ? `i${d.insumo_id}` : `p${d.producto_id}`);

    // El stock ya consumido en ventas no se puede devolver
    for (const d of compra.detalles) {
      const item = itemDe(d);
      if (Number(item.stock_actual) < Number(d.cantidad)) {
        await transaction.rollback();
        return res.status(400).json({
          error: `No se puede anular: de "${item.nombre}" ya se consumió parte de lo comprado`,
        });
      }
    }
    for (const d of compra.detalles) {
      const item = itemDe(d);
      await item.update({
        stock_actual: Number((Number(item.stock_actual) - Number(d.cantidad)).toFixed(3)),
      }, { transaction });
    }

    await compra.update({ estado: 'anulada' }, { transaction });
    if (compra.cuenta) {
      await compra.cuenta.update({ estado: 'anulada', saldo: 0 }, { transaction });
    }
    await registrarBitacora(req, 'compra_anulada', {
      entidad: 'compra', entidad_id: compra.id, nivel: 'alerta', transaction,
      detalle: { documento: compra.numero_documento, total: Number(compra.total) },
    });

    await transaction.commit();
    return res.json({ mensaje: 'Compra anulada y stock revertido', compra_id: compra.id });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    next(error);
  }
};

// ---------------- Cuentas por pagar ----------------

// GET /api/compras/cuentas-por-pagar?estado=&proveedor_id=&vencidas=true
const obtenerCuentasPorPagar = async (req, res, next) => {
  try {
    const { estado, proveedor_id, vencidas } = req.query;
    const where = {};
    if (estado) where.estado = estado;
    if (proveedor_id) where.proveedor_id = proveedor_id;
    if (vencidas === 'true') {
      where.fecha_vencimiento = { [Op.lt]: hoy() };
      where.estado = ['pendiente', 'parcial'];
    }

    const cuentas = await CuentaPorPagar.findAll({
      where,
      include: [
        { model: Proveedor, as: 'proveedor', attributes: ['id', 'nombre'] },
        { model: Compra, as: 'compra', attributes: ['id', 'numero_documento', 'fecha_compra'] },
      ],
      order: [['fecha_vencimiento', 'ASC']],
    });
    return res.json(cuentas);
  } catch (error) {
    next(error);
  }
};

// GET /api/compras/cuentas-por-pagar/resumen
const resumenCuentasPorPagar = async (req, res, next) => {
  try {
    const cuentas = await CuentaPorPagar.findAll({
      where: { estado: ['pendiente', 'parcial'] },
      include: [{ model: Proveedor, as: 'proveedor', attributes: ['id', 'nombre'] }],
    });

    const fechaHoy = hoy();
    let pendienteC = 0;
    let vencidoC = 0;
    const porProveedor = new Map();

    for (const c of cuentas) {
      const saldoC = aCentavos(c.saldo);
      pendienteC += saldoC;
      const vencida = c.fecha_vencimiento < fechaHoy;
      if (vencida) vencidoC += saldoC;

      const p = porProveedor.get(c.proveedor_id) || {
        proveedor_id: c.proveedor_id, proveedor: c.proveedor.nombre, saldoC: 0, vencidoC: 0,
      };
      p.saldoC += saldoC;
      if (vencida) p.vencidoC += saldoC;
      porProveedor.set(c.proveedor_id, p);
    }

    return res.json({
      total_pendiente: aDolares(pendienteC),
      total_vencido: aDolares(vencidoC),
      por_proveedor: Array.from(porProveedor.values()).map(p => ({
        proveedor_id: p.proveedor_id,
        proveedor: p.proveedor,
        saldo: aDolares(p.saldoC),
        vencido: aDolares(p.vencidoC),
      })),
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/compras/cuentas-por-pagar/:id/pagos  { monto, metodo, referencia? }
const registrarPagoProveedor = async (req, res, next) => {
  const { monto, metodo, referencia } = req.body;

  if (!METODOS_PAGO.includes(metodo)) {
    return res.status(400).json({ error: `metodo debe ser uno de: ${METODOS_PAGO.join(', ')}` });
  }
  const montoC = aCentavos(monto);
  if (!Number.isFinite(montoC) || montoC <= 0) {
    return res.status(400).json({ error: 'El monto debe ser mayor a 0' });
  }

  const transaction = await sequelize.transaction();
  try {
    const cuenta = await CuentaPorPagar.findByPk(req.params.id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!cuenta) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Cuenta por pagar no encontrada' });
    }
    if (!['pendiente', 'parcial'].includes(cuenta.estado)) {
      await transaction.rollback();
      return res.status(400).json({ error: `La cuenta está "${cuenta.estado}" y no admite pagos` });
    }

    const saldoC = aCentavos(cuenta.saldo);
    if (montoC > saldoC) {
      await transaction.rollback();
      return res.status(400).json({ error: `El monto excede el saldo pendiente ($${aDolares(saldoC).toFixed(2)})` });
    }

    const pago = await PagoProveedor.create({
      cuenta_id: cuenta.id,
      monto: aDolares(montoC),
      metodo,
      referencia,
    }, { transaction });

    const nuevoSaldoC = saldoC - montoC;
    await cuenta.update({
      saldo: aDolares(nuevoSaldoC),
      estado: nuevoSaldoC === 0 ? 'pagada' : 'parcial',
    }, { transaction });

    await registrarBitacora(req, 'pago_proveedor', {
      entidad: 'cuenta_por_pagar', entidad_id: cuenta.id, transaction,
      detalle: { monto: aDolares(montoC), metodo, referencia },
    });

    await transaction.commit();
    return res.status(201).json({ pago, cuenta });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

// GET /api/compras/reporte/costos?desde=&hasta=  -> costos de compra e IVA crédito fiscal
const reporteCostos = async (req, res, next) => {
  try {
    const { desde, hasta } = req.query;
    const where = { estado: 'registrada' };
    if (desde || hasta) {
      where.fecha_compra = {};
      if (desde) where.fecha_compra[Op.gte] = desde;
      if (hasta) where.fecha_compra[Op.lte] = hasta;
    }

    const compras = await Compra.findAll({
      where,
      include: [{ model: Proveedor, as: 'proveedor', attributes: ['id', 'nombre'] }],
    });

    let subtotalC = 0;
    let ivaC = 0;
    let totalC = 0;
    const porProveedor = new Map();

    for (const c of compras) {
      subtotalC += aCentavos(c.subtotal);
      ivaC += aCentavos(c.iva_monto);
      totalC += aCentavos(c.total);

      const p = porProveedor.get(c.proveedor_id) || { proveedor: c.proveedor.nombre, cantidad: 0, totalC: 0 };
      p.cantidad += 1;
      p.totalC += aCentavos(c.total);
      porProveedor.set(c.proveedor_id, p);
    }

    return res.json({
      desde: desde || null,
      hasta: hasta || null,
      cantidad_compras: compras.length,
      costo_sin_iva: aDolares(subtotalC),
      iva_credito_fiscal: aDolares(ivaC),
      total_compras: aDolares(totalC),
      por_proveedor: Array.from(porProveedor.values()).map(p => ({
        proveedor: p.proveedor, compras: p.cantidad, total: aDolares(p.totalC),
      })),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  registrarCompra,
  obtenerCompras,
  obtenerCompra,
  anularCompra,
  obtenerCuentasPorPagar,
  resumenCuentasPorPagar,
  registrarPagoProveedor,
  reporteCostos,
};