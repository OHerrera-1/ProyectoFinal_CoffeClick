const { Op } = require('sequelize');
const { sequelize } = require('../config/database');
const { Turno, PagoFactura, MovimientoCaja, Factura } = require('../models');

const METODOS = ['efectivo', 'tarjeta', 'bitcoin', 'chivo_wallet'];

const aCentavos = (v) => Math.round(Number(v) * 100);
const aDolares = (c) => c / 100;

// Calcula lo que deberia haber en caja según lo registrado en el turno.
// Los pagos de facturas anuladas no cuentan.
const calcularResumen = async (turno, transaction) => {
  const pagos = await PagoFactura.findAll({
    where: { turno_id: turno.id },
    include: [{ model: Factura, as: 'factura', attributes: ['id', 'estado', 'numero_correlativo'] }],
    transaction,
  });
  const movimientos = await MovimientoCaja.findAll({ where: { turno_id: turno.id }, transaction });

  const ventasC = { efectivo: 0, tarjeta: 0, bitcoin: 0, chivo_wallet: 0 };
  const facturas = new Set();
  let anuladasC = 0;

  for (const p of pagos) {
    if (p.factura && p.factura.estado === 'anulada') {
      anuladasC += aCentavos(p.monto);
      continue;
    }
    ventasC[p.metodo] += aCentavos(p.monto);
    facturas.add(p.factura_id);
  }

  let ingresosC = 0;
  let egresosC = 0;
  for (const m of movimientos) {
    if (m.tipo === 'ingreso') ingresosC += aCentavos(m.monto);
    else egresosC += aCentavos(m.monto);
  }

  const efectivoEsperadoC = aCentavos(turno.monto_apertura) + ventasC.efectivo + ingresosC - egresosC;
  const totalVentasC = Object.values(ventasC).reduce((a, b) => a + b, 0);

  return {
    monto_apertura: Number(turno.monto_apertura),
    ventas_por_metodo: {
      efectivo: aDolares(ventasC.efectivo),
      tarjeta: aDolares(ventasC.tarjeta),
      bitcoin: aDolares(ventasC.bitcoin),
      chivo_wallet: aDolares(ventasC.chivo_wallet),
    },
    total_ventas: aDolares(totalVentasC),
    facturas_cobradas: facturas.size,
    pagos_de_facturas_anuladas: aDolares(anuladasC),
    ingresos_efectivo: aDolares(ingresosC),
    egresos_efectivo: aDolares(egresosC),
    // Lo que debe haber por método (en efectivo incluye fondo inicial y movimientos)
    esperado: {
      efectivo: aDolares(efectivoEsperadoC),
      tarjeta: aDolares(ventasC.tarjeta),
      bitcoin: aDolares(ventasC.bitcoin),
      chivo_wallet: aDolares(ventasC.chivo_wallet),
    },
  };
};

const obtenerTurnoOError = async (id, res, transaction) => {
  const turno = await Turno.findByPk(id, { transaction });
  if (!turno) {
    res.status(404).json({ error: 'Turno no encontrado' });
    return null;
  }
  return turno;
};

// POST /api/caja/turnos/abrir  { cajero_id, cajero_nombre?, monto_apertura }
const abrirTurno = async (req, res, next) => {
  try {
    const { cajero_id, cajero_nombre, monto_apertura } = req.body;

    if (!Number.isInteger(Number(cajero_id)) || Number(cajero_id) <= 0) {
      return res.status(400).json({ error: 'cajero_id es requerido' });
    }
    const apertura = monto_apertura === undefined ? 0 : Number(monto_apertura);
    if (!Number.isFinite(apertura) || apertura < 0) {
      return res.status(400).json({ error: 'monto_apertura no puede ser negativo' });
    }

    const abierto = await Turno.findOne({ where: { cajero_id, estado: 'abierto' } });
    if (abierto) {
      return res.status(409).json({
        error: `El cajero ya tiene un turno abierto (id ${abierto.id}). Debe cerrarlo antes de abrir otro`,
      });
    }

    const turno = await Turno.create({
      cajero_id,
      cajero_nombre,
      monto_apertura: aDolares(aCentavos(apertura)),
    });
    return res.status(201).json(turno);
  } catch (error) {
    next(error);
  }
};

// GET /api/caja/turnos/abierto?cajero_id=1
const obtenerTurnoAbierto = async (req, res, next) => {
  try {
    const { cajero_id } = req.query;
    if (!cajero_id) return res.status(400).json({ error: 'cajero_id es requerido' });

    const turno = await Turno.findOne({ where: { cajero_id, estado: 'abierto' } });
    if (!turno) return res.status(404).json({ error: 'El cajero no tiene un turno abierto' });
    return res.json(turno);
  } catch (error) {
    next(error);
  }
};

// GET /api/caja/turnos?estado=&cajero_id=&desde=&hasta=
const obtenerTurnos = async (req, res, next) => {
  try {
    const { estado, cajero_id, desde, hasta } = req.query;
    const where = {};
    if (estado) where.estado = estado;
    if (cajero_id) where.cajero_id = cajero_id;
    if (desde || hasta) {
      where.fecha_apertura = {};
      if (desde) where.fecha_apertura[Op.gte] = new Date(`${desde}T00:00:00`);
      if (hasta) where.fecha_apertura[Op.lte] = new Date(`${hasta}T23:59:59`);
    }
    const turnos = await Turno.findAll({ where, order: [['fecha_apertura', 'DESC']] });
    return res.json(turnos);
  } catch (error) {
    next(error);
  }
};

// GET /api/caja/turnos/:id  -> turno + resumen calculado
const obtenerTurno = async (req, res, next) => {
  try {
    const turno = await obtenerTurnoOError(req.params.id, res);
    if (!turno) return;

    const movimientos = await MovimientoCaja.findAll({
      where: { turno_id: turno.id },
      order: [['created_at', 'ASC']],
    });
    const resumen = await calcularResumen(turno);
    return res.json({ turno, resumen, movimientos });
  } catch (error) {
    next(error);
  }
};

// POST /api/caja/turnos/:id/movimientos  { tipo: 'ingreso'|'egreso', concepto, monto }
const registrarMovimiento = async (req, res, next) => {
  try {
    const { tipo, concepto, monto } = req.body;

    if (!['ingreso', 'egreso'].includes(tipo)) {
      return res.status(400).json({ error: 'tipo debe ser ingreso o egreso' });
    }
    if (!concepto || !String(concepto).trim()) {
      return res.status(400).json({ error: 'El concepto es requerido' });
    }
    const montoC = aCentavos(monto);
    if (!Number.isFinite(montoC) || montoC <= 0) {
      return res.status(400).json({ error: 'El monto debe ser mayor a 0' });
    }

    const turno = await obtenerTurnoOError(req.params.id, res);
    if (!turno) return;
    if (turno.estado !== 'abierto') {
      return res.status(400).json({ error: 'El turno está cerrado' });
    }

    const movimiento = await MovimientoCaja.create({
      turno_id: turno.id,
      tipo,
      concepto: String(concepto).trim(),
      monto: aDolares(montoC),
    });
    return res.status(201).json(movimiento);
  } catch (error) {
    next(error);
  }
};

// POST /api/caja/pagos
// { factura_id, turno_id (o cajero_id), pagos: [{ metodo, monto, referencia? }] }
// La suma de los pagos debe ser igual al total de la factura.
// (Si el cliente paga con billete mayor, se registra solo lo que cubre la factura; el vuelto no entra.)
const registrarPagos = async (req, res, next) => {
  const { factura_id, turno_id, cajero_id, pagos } = req.body;

  if (!factura_id) return res.status(400).json({ error: 'factura_id es requerido' });
  if (!turno_id && !cajero_id) {
    return res.status(400).json({ error: 'Se requiere turno_id o cajero_id' });
  }
  if (!Array.isArray(pagos) || pagos.length === 0) {
    return res.status(400).json({ error: 'Se requiere al menos un pago' });
  }
  for (const p of pagos) {
    if (!METODOS.includes(p.metodo)) {
      return res.status(400).json({ error: `metodo debe ser uno de: ${METODOS.join(', ')}` });
    }
    const c = aCentavos(p.monto);
    if (!Number.isFinite(c) || c <= 0) {
      return res.status(400).json({ error: 'Cada pago debe tener un monto mayor a 0' });
    }
  }

  const transaction = await sequelize.transaction();
  try {
    const turno = turno_id
      ? await Turno.findByPk(turno_id, { transaction })
      : await Turno.findOne({ where: { cajero_id, estado: 'abierto' }, transaction });

    if (!turno) {
      await transaction.rollback();
      return res.status(404).json({ error: 'No hay un turno abierto para registrar el cobro' });
    }
    if (turno.estado !== 'abierto') {
      await transaction.rollback();
      return res.status(400).json({ error: 'El turno está cerrado' });
    }

    const factura = await Factura.findByPk(factura_id, { transaction });
    if (!factura) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Factura no encontrada' });
    }
    if (factura.estado !== 'emitida') {
      await transaction.rollback();
      return res.status(400).json({ error: 'No se puede cobrar una factura anulada' });
    }

    const yaCobrada = await PagoFactura.count({ where: { factura_id }, transaction });
    if (yaCobrada > 0) {
      await transaction.rollback();
      return res.status(409).json({ error: 'La factura ya tiene pagos registrados' });
    }

    const sumaC = pagos.reduce((acc, p) => acc + aCentavos(p.monto), 0);
    const totalC = aCentavos(factura.total);
    if (sumaC !== totalC) {
      await transaction.rollback();
      return res.status(400).json({
        error: 'La suma de los pagos no coincide con el total de la factura',
        total_factura: aDolares(totalC),
        suma_pagos: aDolares(sumaC),
      });
    }

    const creados = await PagoFactura.bulkCreate(
      pagos.map(p => ({
        factura_id,
        turno_id: turno.id,
        metodo: p.metodo,
        monto: aDolares(aCentavos(p.monto)),
        referencia: p.referencia,
      })),
      { transaction }
    );

    await transaction.commit();
    return res.status(201).json({ turno_id: turno.id, pagos: creados });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

// POST /api/caja/turnos/:id/cerrar
// { conteo: { efectivo, tarjeta, bitcoin, chivo_wallet }, observaciones? }
const cerrarTurno = async (req, res, next) => {
  const { conteo, observaciones } = req.body;

  if (!conteo || conteo.efectivo === undefined) {
    return res.status(400).json({ error: 'conteo.efectivo es requerido' });
  }
  const contadoC = {};
  for (const m of METODOS) {
    const valor = conteo[m] === undefined ? 0 : Number(conteo[m]);
    if (!Number.isFinite(valor) || valor < 0) {
      return res.status(400).json({ error: `conteo.${m} debe ser un número mayor o igual a 0` });
    }
    contadoC[m] = aCentavos(valor);
  }

  const transaction = await sequelize.transaction();
  try {
    const turno = await Turno.findByPk(req.params.id, { transaction });
    if (!turno) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Turno no encontrado' });
    }
    if (turno.estado !== 'abierto') {
      await transaction.rollback();
      return res.status(400).json({ error: 'El turno ya está cerrado' });
    }

    const resumen = await calcularResumen(turno, transaction);

    const cuadre = { esperado: {}, contado: {}, diferencia: {} };
    let cuadrado = true;
    for (const m of METODOS) {
      const esperadoC = aCentavos(resumen.esperado[m]);
      const difC = contadoC[m] - esperadoC;
      cuadre.esperado[m] = aDolares(esperadoC);
      cuadre.contado[m] = aDolares(contadoC[m]);
      cuadre.diferencia[m] = aDolares(difC); // negativo = faltante, positivo = sobrante
      if (difC !== 0) cuadrado = false;
    }

    await turno.update({
      estado: 'cerrado',
      fecha_cierre: new Date(),
      cuadre,
      estado_cuadre: cuadrado ? 'cuadrado' : 'con_diferencia',
      observaciones,
    }, { transaction });

    await transaction.commit();
    return res.json({
      mensaje: cuadrado ? 'Turno cerrado: la caja cuadra' : 'Turno cerrado con diferencias',
      turno,
      resumen,
      cuadre,
    });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

module.exports = {
  abrirTurno,
  obtenerTurnoAbierto,
  obtenerTurnos,
  obtenerTurno,
  registrarMovimiento,
  registrarPagos,
  cerrarTurno,
};