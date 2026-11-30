const { Op } = require('sequelize');
const { sequelize } = require('../config/database');
const {
  Factura, DetalleFactura, Producto, Insumo, Receta, Cliente, Turno, PagoFactura,
} = require('../models');
const { calcularMontos, normalizarItems } = require('../utils/ivaCalculator');
const { generarCorrelativo } = require('../utils/correlativoHelper');
const { validarTarjeta } = require('../utils/validaciones');
const { registrarBitacora } = require('../utils/bitacora');

const METODOS_PAGO = ['efectivo', 'tarjeta', 'bitcoin', 'chivo_wallet'];
const METODOS_CON_REFERENCIA = ['tarjeta', 'bitcoin', 'chivo_wallet'];
const PROPINA_MAX_PCT = 25; // tope de propina sobre el total, evita montos inflados
const aCentavos = (v) => Math.round(Number(v) * 100);

// Error con status HTTP para cortar el flujo dentro del try y responder 4xx
const errorHttp = (status, mensaje, extra = {}) => {
  const err = new Error(mensaje);
  err.status = status;
  err.extra = extra;
  return err;
};

// Suma lo que se necesita de cada insumo / producto de reventa para TODA la orden.
// Así, si dos productos usan leche, se valida contra la suma total y no por separado.
const calcularRequerimientos = (items, productosMap) => {
  const insumos = new Map();   // insumo_id -> { insumo, requerido, producto }
  const reventa = new Map();   // producto_id -> { producto, requerido }

  for (const item of items) {
    const producto = productosMap[item.producto_id];

    if (producto.tipo === 'elaborado') {
      if (!producto.receta || producto.receta.length === 0) {
        throw errorHttp(400, `El producto "${producto.nombre}" no tiene receta configurada`);
      }
      for (const r of producto.receta) {
        const actual = insumos.get(r.insumo_id) || { insumo: r.insumo, requerido: 0, producto: producto.nombre };
        actual.requerido += Number(r.cantidad) * item.cantidad;
        insumos.set(r.insumo_id, actual);
      }
    } else if (producto.stock_actual !== null) {
      const actual = reventa.get(producto.id) || { producto, requerido: 0 };
      actual.requerido += item.cantidad;
      reventa.set(producto.id, actual);
    }
  }

  return { insumos, reventa };
};

// Costo de producir UNA unidad: receta valorada al costo actual de cada insumo,
// o costo promedio de compra si es de reventa.
const costoUnitarioProducto = (producto) => {
  if (producto.tipo === 'reventa') return Number(producto.costo_unitario || 0);
  return producto.receta.reduce((acc, r) => acc + Number(r.cantidad) * Number(r.insumo.costo_unitario), 0);
};

// Valida cada pago y deja solo datos seguros de guardar (nunca el número de tarjeta).
const prepararPagos = (pagos) => pagos.map((p) => {
  if (!METODOS_PAGO.includes(p.metodo)) {
    throw errorHttp(400, `metodo debe ser uno de: ${METODOS_PAGO.join(', ')}`);
  }
  const montoC = aCentavos(p.monto);
  if (!Number.isFinite(montoC) || montoC <= 0) throw errorHttp(400, 'Cada pago debe tener un monto mayor a 0');

  const pago = { metodo: p.metodo, monto: montoC / 100, referencia: null };

  if (METODOS_CON_REFERENCIA.includes(p.metodo)) {
    // Sin comprobante del POS/wallet, un cajero podría registrar como "tarjeta" una venta
    // cobrada en efectivo y quedarse con el dinero. Por eso se exige la referencia.
    const referencia = String(p.referencia || '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{6,40}$/.test(referencia)) {
      throw errorHttp(400, p.metodo === 'tarjeta'
        ? 'El pago con tarjeta requiere el código de autorización del POS (mínimo 6 caracteres)'
        : 'El pago con billetera digital requiere el ID de transacción (mínimo 6 caracteres)');
    }
    pago.referencia = referencia;
  }

  if (p.metodo === 'tarjeta') {
    const tarjeta = validarTarjeta(p.tarjeta);
    if (!tarjeta.valido) throw errorHttp(400, tarjeta.error);
    pago.tarjeta_marca = tarjeta.marca;
    pago.tarjeta_ultimos4 = tarjeta.ultimos4;
    pago.titular_dui = String(p.tarjeta.titular_dui).trim();
  }
  return pago;
});

// POST /api/facturacion
// {
//   tipo: 'FCF'|'CCF', cliente_id?, nombre_cliente?, propina?,
//   items: [{ producto_id, cantidad }],
//   pagos?: [{ metodo, monto, referencia?, tarjeta?: { numero, vencimiento, titular_dui } }]
// }
// El cajero se toma de la sesión (token), nunca del cuerpo de la petición.
const crearFactura = async (req, res, next) => {
  const { tipo, cliente_id: clienteId, nombre_cliente: nombreCliente, items, pagos } = req.body;
  const cajeroId = req.usuario.empleado_id;

  if (!tipo || !['FCF', 'CCF'].includes(tipo)) {
    return res.status(400).json({ error: 'El tipo de factura debe ser FCF o CCF' });
  }
  if (tipo === 'CCF' && !clienteId) {
    return res.status(400).json({ error: 'El CCF requiere un cliente registrado' });
  }

  let itemsNormalizados;
  let pagosPreparados = null;
  const propinaC = aCentavos(req.body.propina || 0);
  try {
    itemsNormalizados = normalizarItems(items);
    if (!Number.isFinite(propinaC) || propinaC < 0) throw errorHttp(400, 'La propina no puede ser negativa');
    if (pagos !== undefined) {
      if (!Array.isArray(pagos) || pagos.length === 0) throw errorHttp(400, 'pagos debe tener al menos un pago');
      if (!cajeroId) throw errorHttp(400, 'Su usuario no está ligado a un empleado cajero; no puede cobrar');
      pagosPreparados = prepararPagos(pagos);
    } else if (propinaC > 0) {
      throw errorHttp(400, 'La propina solo se registra al cobrar la factura');
    }
  } catch (error) {
    return res.status(error.status || 400).json({ error: error.message });
  }

  const transaction = await sequelize.transaction();

  try {
    const productosIds = itemsNormalizados.map(i => i.producto_id);
    const productos = await Producto.findAll({
      where: { id: productosIds, es_activo: true },
      include: [{ model: Receta, as: 'receta', include: [{ model: Insumo, as: 'insumo' }] }],
      transaction,
    });

    if (productos.length !== productosIds.length) {
      throw errorHttp(400, 'Uno o más productos no existen o están inactivos');
    }

    const productosMap = {};
    productos.forEach(p => { productosMap[p.id] = p; });

    // El precio SIEMPRE sale de la base de datos: el cajero no puede cambiarlo
    const itemsConPrecio = itemsNormalizados.map(item => ({
      ...item,
      precio_unitario: parseFloat(productosMap[item.producto_id].precio_venta),
      nombre_producto: productosMap[item.producto_id].nombre,
    }));

    // 1) Validar stock de toda la orden
    const { insumos, reventa } = calcularRequerimientos(itemsConPrecio, productosMap);

    for (const { insumo, requerido, producto } of insumos.values()) {
      if (Number(insumo.stock_actual) < requerido) {
        throw errorHttp(400, `Stock insuficiente de "${insumo.nombre}" para preparar "${producto}"`, {
          stock_disponible: Number(insumo.stock_actual),
          stock_requerido: requerido,
        });
      }
    }
    for (const { producto, requerido } of reventa.values()) {
      if (Number(producto.stock_actual) < requerido) {
        throw errorHttp(400, `Stock insuficiente del producto "${producto.nombre}"`, {
          stock_disponible: Number(producto.stock_actual),
          stock_requerido: requerido,
        });
      }
    }

    // 2) Cliente (el CCF solo se emite a contribuyentes con NIT y NRC)
    let clienteNombre = nombreCliente || 'Consumidor Final';
    if (clienteId) {
      const cliente = await Cliente.findByPk(clienteId, { transaction });
      if (!cliente || !cliente.es_activo) throw errorHttp(400, 'Cliente no encontrado');
      if (tipo === 'CCF' && (cliente.tipo !== 'juridico' || !cliente.nrc || !cliente.nit)) {
        throw errorHttp(400, 'El CCF solo puede emitirse a un cliente contribuyente con NIT y NRC');
      }
      clienteNombre = cliente.nombre;
    }

    // 3) Montos e IVA (13%). La propina va aparte: no es venta gravada.
    const { subtotal, iva_monto: ivaMonto, total, lineas } = calcularMontos(itemsConPrecio, tipo);
    if (propinaC > Math.round((aCentavos(total) * PROPINA_MAX_PCT) / 100)) {
      throw errorHttp(400, `La propina no puede superar el ${PROPINA_MAX_PCT}% del total`);
    }

    // 4) Turno de caja del cajero de la sesión y validación de pagos
    let turno = null;
    if (pagosPreparados) {
      turno = await Turno.findOne({ where: { cajero_id: cajeroId, estado: 'abierto' }, transaction });
      if (!turno) throw errorHttp(400, 'No tiene un turno de caja abierto');

      const sumaC = pagosPreparados.reduce((acc, p) => acc + aCentavos(p.monto), 0);
      const esperadoC = aCentavos(total) + propinaC;
      if (sumaC !== esperadoC) {
        throw errorHttp(400, 'La suma de los pagos no coincide con el total más la propina', {
          total_factura: total, propina: propinaC / 100, suma_pagos: sumaC / 100,
        });
      }

      // Una misma autorización / transacción no puede usarse dos veces
      const referencias = pagosPreparados.filter((p) => p.referencia);
      if (new Set(referencias.map((p) => `${p.metodo}:${p.referencia}`)).size !== referencias.length) {
        throw errorHttp(400, 'Hay referencias de pago repetidas en esta venta');
      }
      if (referencias.length > 0) {
        const repetida = await PagoFactura.findOne({
          where: { [Op.or]: referencias.map((p) => ({ metodo: p.metodo, referencia: p.referencia })) },
          transaction,
        });
        if (repetida) {
          await registrarBitacora(req, 'referencia_pago_duplicada', {
            entidad: 'pago', entidad_id: repetida.id, nivel: 'alerta', detalle: { referencia: repetida.referencia },
          });
          throw errorHttp(409, `La referencia ${repetida.referencia} ya fue usada en otra venta`);
        }
      }
    }

    // 5) Guardar factura y detalle (con el costo congelado para el reporte de ganancias)
    const numeroCorrelativo = await generarCorrelativo(tipo, transaction);

    const factura = await Factura.create({
      tipo,
      numero_correlativo: numeroCorrelativo,
      cliente_id: clienteId || null,
      nombre_cliente: clienteNombre,
      subtotal,
      iva_monto: ivaMonto,
      total,
      propina: propinaC / 100,
      cajero_id: cajeroId || null,
      usuario_id: req.usuario.id,
    }, { transaction });

    await DetalleFactura.bulkCreate(lineas.map(linea => ({
      factura_id: factura.id,
      producto_id: linea.producto_id,
      nombre_producto: linea.nombre_producto,
      cantidad: linea.cantidad,
      precio_unitario: linea.precio_unitario,
      subtotal_linea: linea.subtotal_linea,
      costo_unitario: Number(costoUnitarioProducto(productosMap[linea.producto_id]).toFixed(4)),
    })), { transaction });

    // 6) Descontar inventario (recetas e insumos / productos de reventa)
    for (const [insumoId, { requerido }] of insumos) {
      await Insumo.increment({ stock_actual: -requerido }, { where: { id: insumoId }, transaction });
    }
    for (const [productoId, { requerido }] of reventa) {
      await Producto.increment({ stock_actual: -requerido }, { where: { id: productoId }, transaction });
    }

    // 7) Registrar pagos en caja
    if (turno) {
      await PagoFactura.bulkCreate(pagosPreparados.map(p => ({
        ...p, factura_id: factura.id, turno_id: turno.id,
      })), { transaction });
    }

    await transaction.commit();

    const facturaCompleta = await Factura.findByPk(factura.id, {
      include: [
        { model: DetalleFactura, as: 'detalles' },
        { model: Cliente, as: 'cliente' },
        { model: PagoFactura, as: 'pagos' },
      ],
    });

    return res.status(201).json(facturaCompleta);
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    if (error.status) {
      return res.status(error.status).json({ error: error.message, ...error.extra });
    }
    next(error);
  }
};

// GET /api/facturacion?tipo=&estado=&fecha_inicio=&fecha_fin=
// El cajero solo ve sus propias facturas.
const obtenerFacturas = async (req, res, next) => {
  try {
    const { tipo, estado, fecha_inicio: fechaInicio, fecha_fin: fechaFin } = req.query;
    const where = {};

    if (tipo) where.tipo = tipo;
    if (estado) where.estado = estado;
    if (req.usuario.rol === 'cajero') where.cajero_id = req.usuario.empleado_id;
    if (fechaInicio || fechaFin) {
      where.fecha_emision = {};
      if (fechaInicio) where.fecha_emision[Op.gte] = new Date(fechaInicio);
      if (fechaFin) where.fecha_emision[Op.lte] = new Date(fechaFin);
    }

    const facturas = await Factura.findAll({
      where,
      include: [
        { model: DetalleFactura, as: 'detalles' },
        { model: Cliente, as: 'cliente' },
        { model: PagoFactura, as: 'pagos' },
      ],
      order: [['fecha_emision', 'DESC']],
    });

    return res.json(facturas);
  } catch (error) {
    next(error);
  }
};

const obtenerFactura = async (req, res, next) => {
  try {
    const factura = await Factura.findByPk(req.params.id, {
      include: [
        { model: DetalleFactura, as: 'detalles' },
        { model: Cliente, as: 'cliente' },
        { model: PagoFactura, as: 'pagos' },
      ],
    });

    if (!factura) return res.status(404).json({ error: 'Factura no encontrada' });
    if (req.usuario.rol === 'cajero' && factura.cajero_id !== req.usuario.empleado_id) {
      return res.status(403).json({ error: 'No tiene permiso para ver esta factura' });
    }

    return res.json(factura);
  } catch (error) {
    next(error);
  }
};

// PATCH /api/facturacion/:id/anular  { motivo }   (solo administrador)
// No se puede anular si el turno donde se cobró ya se cerró: ese dinero ya se contó.
const anularFactura = async (req, res, next) => {
  const motivo = String(req.body.motivo || '').trim();
  if (motivo.length < 10) {
    return res.status(400).json({ error: 'Indique el motivo de la anulación (mínimo 10 caracteres)' });
  }

  const transaction = await sequelize.transaction();
  try {
    const factura = await Factura.findByPk(req.params.id, {
      include: [
        { model: DetalleFactura, as: 'detalles' },
        { model: PagoFactura, as: 'pagos', include: [{ model: Turno, as: 'turno' }] },
      ],
      transaction,
    });

    if (!factura) throw errorHttp(404, 'Factura no encontrada');
    if (factura.estado === 'anulada') throw errorHttp(400, 'La factura ya está anulada');
    if (factura.pagos.some((p) => p.turno && p.turno.estado !== 'abierto')) {
      throw errorHttp(400, 'No se puede anular: el turno de caja donde se cobró ya fue cerrado');
    }

    for (const detalle of factura.detalles) {
      const producto = await Producto.findByPk(detalle.producto_id, {
        include: [{ model: Receta, as: 'receta' }],
        transaction,
      });

      if (producto && producto.tipo === 'elaborado') {
        for (const recetaItem of producto.receta) {
          const cantidadRestaurar = recetaItem.cantidad * detalle.cantidad;
          await Insumo.increment(
            { stock_actual: cantidadRestaurar },
            { where: { id: recetaItem.insumo_id }, transaction }
          );
        }
      } else if (producto && producto.stock_actual !== null) {
        await Producto.increment(
          { stock_actual: detalle.cantidad },
          { where: { id: producto.id }, transaction }
        );
      }
    }

    await factura.update({
      estado: 'anulada',
      motivo_anulacion: motivo,
      anulada_por: req.usuario.id,
      fecha_anulacion: new Date(),
    }, { transaction });

    await registrarBitacora(req, 'factura_anulada', {
      entidad: 'factura', entidad_id: factura.id, nivel: 'alerta', transaction,
      detalle: { correlativo: factura.numero_correlativo, total: Number(factura.total), motivo, cajero_id: factura.cajero_id },
    });

    await transaction.commit();
    return res.json({ mensaje: 'Factura anulada exitosamente', factura });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    if (error.status) return res.status(error.status).json({ error: error.message });
    next(error);
  }
};

module.exports = {
  crearFactura,
  obtenerFacturas,
  obtenerFactura,
  anularFactura,
};
