const { Op } = require('sequelize');
const { sequelize } = require('../config/database');
const {
  Turno, PagoFactura, MovimientoCaja, Factura, Empleado,
} = require('../models');
const { registrarBitacora } = require('../utils/bitacora');

const METODOS = ['efectivo', 'tarjeta', 'bitcoin', 'chivo_wallet'];
const LIMITE_EGRESO_CAJERO = Number(process.env.CAJA_LIMITE_EGRESO || 25);

const aCentavos = (v) => Math.round(Number(v) * 100);
const aDolares = (c) => c / 100;

const esCajero = (req) => req.usuario.rol === 'cajero';

// Un cajero solo puede operar sobre SU turno
const verificarDueno = (req, turno) => !esCajero(req) || turno.cajero_id === req.usuario.empleado_id;

// Calcula lo que debería haber en caja según lo registrado en el turno.
// Los pagos de facturas anuladas no cuentan. Los pagos ya incluyen la propina.
const calcularResumen = async (turno, transaction) => {
  const pagos = await PagoFactura.findAll({
    where: { turno_id: turno.id },
    include: [{ model: Factura, as: 'factura', attributes: ['id', 'estado', 'numero_correlativo', 'propina'] }],
    transaction,
  });
  const movimientos = await MovimientoCaja.findAll({ where: { turno_id: turno.id }, transaction });

  const ventasC = { efectivo: 0, tarjeta: 0, bitcoin: 0, chivo_wallet: 0 };
  const facturas = new Map();
  let anuladasC = 0;

  for (const p of pagos) {
    if (p.factura && p.factura.estado === 'anulada') {
      anuladasC += aCentavos(p.monto);
      continue;
    }
    ventasC[p.metodo] += aCentavos(p.monto);
    if (p.factura) facturas.set(p.factura_id, aCentavos(p.factura.propina || 0));
  }

  let ingresosC = 0;
  let egresosC = 0;
  for (const m of movimientos) {
    if (m.tipo === 'ingreso') ingresosC += aCentavos(m.monto);
    else egresosC += aCentavos(m.monto);
  }

  const propinasC = [...facturas.values()].reduce((a, b) => a + b, 0);
  const efectivoEsperadoC = aCentavos(turno.monto_apertura) + ventasC.efectivo + ingresosC - egresosC;
  const totalCobradoC = Object.values(ventasC).reduce((a, b) => a + b, 0);

  return {
    monto_apertura: Number(turno.monto_apertura),
    ventas_por_metodo: Object.fromEntries(METODOS.map((m) => [m, aDolares(ventasC[m])])),
    total_ventas: aDolares(totalCobradoC - propinasC),
    propinas: aDolares(propinasC),
    total_cobrado: aDolares(totalCobradoC),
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

// Cierre ciego: mientras el turno está abierto, el cajero NO ve cuánto debería haber.
// Si lo viera, podría sacar el sobrante sin que se note en el cuadre.
const resumenParaCajero = (resumen) => ({
  cierre_ciego: true,
  monto_apertura: resumen.monto_apertura,
  facturas_cobradas: resumen.facturas_cobradas,
  ingresos_efectivo: resumen.ingresos_efectivo,
  egresos_efectivo: resumen.egresos_efectivo,
});

// POST /api/caja/turnos/abrir  { monto_apertura, cajero_id? (solo administrador) }
const abrirTurno = async (req, res, next) => {
  try {
    const cajeroId = esCajero(req) ? req.usuario.empleado_id : Number(req.body.cajero_id || req.usuario.empleado_id);
    if (!Number.isInteger(cajeroId) || cajeroId <= 0) {
      return res.status(400).json({ error: 'Seleccione el cajero (el usuario debe estar ligado a un empleado)' });
    }
    const cajero = await Empleado.findByPk(cajeroId);
    if (!cajero || !cajero.es_activo || !['cajero', 'gerente'].includes(cajero.cargo)) {
      return res.status(400).json({ error: 'El empleado no existe, está inactivo o no es cajero/gerente' });
    }

    const apertura = req.body.monto_apertura === undefined ? 0 : Number(req.body.monto_apertura);
    if (!Number.isFinite(apertura) || apertura < 0) {
      return res.status(400).json({ error: 'monto_apertura no puede ser negativo' });
    }

    const abierto = await Turno.findOne({ where: { cajero_id: cajeroId, estado: 'abierto' } });
    if (abierto) {
      return res.status(409).json({
        error: `El cajero ya tiene un turno abierto (id ${abierto.id}). Debe cerrarlo antes de abrir otro`,
        turno: abierto,
      });
    }

    const turno = await Turno.create({
      cajero_id: cajeroId,
      cajero_nombre: `${cajero.nombre} ${cajero.apellido}`,
      monto_apertura: aDolares(aCentavos(apertura)),
    });
    await registrarBitacora(req, 'turno_abierto', { entidad: 'turno', entidad_id: turno.id, detalle: { monto_apertura: apertura } });
    return res.status(201).json(turno);
  } catch (error) {
    next(error);
  }
};

// GET /api/caja/turnos/abierto?cajero_id=  (el cajero siempre consulta el suyo)
const obtenerTurnoAbierto = async (req, res, next) => {
  try {
    const cajeroId = esCajero(req) ? req.usuario.empleado_id : (req.query.cajero_id || req.usuario.empleado_id);
    if (!cajeroId) return res.status(400).json({ error: 'cajero_id es requerido' });

    const turno = await Turno.findOne({ where: { cajero_id: cajeroId, estado: 'abierto' } });
    if (!turno) return res.status(404).json({ error: 'El cajero no tiene un turno abierto' });
    return res.json(turno);
  } catch (error) {
    next(error);
  }
};

// GET /api/caja/turnos?estado=&cajero_id=&desde=&hasta=
const obtenerTurnos = async (req, res, next) => {
  try {
    const { estado, cajero_id: cajeroId, desde, hasta } = req.query;
    const where = {};
    if (estado) where.estado = estado;
    if (esCajero(req)) where.cajero_id = req.usuario.empleado_id;
    else if (cajeroId) where.cajero_id = cajeroId;
    if (desde || hasta) {
      where.fecha_apertura = {};
      if (desde) where.fecha_apertura[Op.gte] = new Date(`${desde}T00:00:00`);
      if (hasta) where.fecha_apertura[Op.lte] = new Date(`${hasta}T23:59:59`);
    }
    const turnos = await Turno.findAll({ where, order: [['fecha_apertura', 'DESC']], limit: 200 });
    return res.json(turnos);
  } catch (error) {
    next(error);
  }
};

// GET /api/caja/turnos/:id  -> turno + resumen (ciego para el cajero mientras esté abierto)
const obtenerTurno = async (req, res, next) => {
  try {
    const turno = await Turno.findByPk(req.params.id);
    if (!turno) return res.status(404).json({ error: 'Turno no encontrado' });
    if (!verificarDueno(req, turno)) return res.status(403).json({ error: 'No puede consultar el turno de otro cajero' });

    const movimientos = await MovimientoCaja.findAll({
      where: { turno_id: turno.id },
      order: [['created_at', 'ASC']],
    });
    const resumen = await calcularResumen(turno);
    const ciego = esCajero(req) && turno.estado === 'abierto';
    return res.json({ turno, resumen: ciego ? resumenParaCajero(resumen) : resumen, movimientos });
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
    if (!concepto || String(concepto).trim().length < 5) {
      return res.status(400).json({ error: 'Describa el concepto del movimiento (mínimo 5 caracteres)' });
    }
    const montoC = aCentavos(monto);
    if (!Number.isFinite(montoC) || montoC <= 0) {
      return res.status(400).json({ error: 'El monto debe ser mayor a 0' });
    }

    const turno = await Turno.findByPk(req.params.id);
    if (!turno) return res.status(404).json({ error: 'Turno no encontrado' });
    if (!verificarDueno(req, turno)) return res.status(403).json({ error: 'No puede registrar movimientos en el turno de otro cajero' });
    if (turno.estado !== 'abierto') return res.status(400).json({ error: 'El turno está cerrado' });

    if (tipo === 'egreso') {
      if (esCajero(req) && montoC > aCentavos(LIMITE_EGRESO_CAJERO)) {
        await registrarBitacora(req, 'egreso_rechazado', {
          entidad: 'turno', entidad_id: turno.id, nivel: 'alerta', detalle: { monto: montoC / 100, concepto },
        });
        return res.status(403).json({
          error: `Los retiros mayores a $${LIMITE_EGRESO_CAJERO.toFixed(2)} requieren un administrador`,
        });
      }
      const resumen = await calcularResumen(turno);
      if (montoC > aCentavos(resumen.esperado.efectivo)) {
        return res.status(400).json({ error: 'No hay suficiente efectivo en caja para ese retiro' });
      }
    }

    const movimiento = await MovimientoCaja.create({
      turno_id: turno.id,
      tipo,
      concepto: String(concepto).trim(),
      monto: aDolares(montoC),
    });
    await registrarBitacora(req, `caja_${tipo}`, {
      entidad: 'turno', entidad_id: turno.id, detalle: { monto: montoC / 100, concepto: movimiento.concepto },
    });
    return res.status(201).json(movimiento);
  } catch (error) {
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
    const turno = await Turno.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!turno) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Turno no encontrado' });
    }
    if (!verificarDueno(req, turno)) {
      await transaction.rollback();
      return res.status(403).json({ error: 'No puede cerrar el turno de otro cajero' });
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

    await registrarBitacora(req, cuadrado ? 'turno_cerrado' : 'turno_cerrado_con_diferencia', {
      entidad: 'turno', entidad_id: turno.id, nivel: cuadrado ? 'info' : 'alerta', transaction,
      detalle: { cajero: turno.cajero_nombre, diferencia: cuadre.diferencia },
    });

    await transaction.commit();
    return res.json({
      mensaje: cuadrado ? 'Turno cerrado: la caja cuadra' : 'Turno cerrado con diferencias',
      turno,
      resumen,
      cuadre,
    });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    next(error);
  }
};

module.exports = {
  abrirTurno,
  obtenerTurnoAbierto,
  obtenerTurnos,
  obtenerTurno,
  registrarMovimiento,
  cerrarTurno,
  calcularResumen,
};