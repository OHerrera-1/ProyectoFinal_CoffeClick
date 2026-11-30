const { sequelize } = require('../config/database');
const { AjusteInventario } = require('../models');
const { registrarBitacora } = require('./bitacora');

// Aplica un ajuste manual de stock a un insumo o producto de reventa.
// tipo: 'entrada' (+cantidad), 'salida' (−cantidad, merma) o 'ajuste' (conteo físico = cantidad)
// Guarda el ajuste valorado al costo y lo registra en bitácora.
const aplicarAjusteStock = async (req, item, { esInsumo }) => {
  const { tipo } = req.body;
  const cantidad = Number(req.body.cantidad);
  const motivo = String(req.body.motivo || '').trim();

  if (!['entrada', 'salida', 'ajuste'].includes(tipo)) {
    return { status: 400, cuerpo: { error: 'tipo debe ser entrada, salida o ajuste' } };
  }
  if (!Number.isFinite(cantidad) || cantidad < 0 || (tipo !== 'ajuste' && cantidad === 0)) {
    return { status: 400, cuerpo: { error: 'La cantidad debe ser un número mayor a 0' } };
  }
  if (motivo.length < 5) {
    return { status: 400, cuerpo: { error: 'Indique el motivo del ajuste (mínimo 5 caracteres)' } };
  }

  const anterior = Number(item.stock_actual ?? 0);
  let nuevo;
  if (tipo === 'entrada') nuevo = anterior + cantidad;
  else if (tipo === 'salida') nuevo = anterior - cantidad;
  else nuevo = cantidad;

  if (nuevo < 0) return { status: 400, cuerpo: { error: 'El ajuste resultaría en stock negativo' } };

  const diferencia = Number((nuevo - anterior).toFixed(3));
  const costo = Number(item.costo_unitario || 0);
  const transaction = await sequelize.transaction();
  try {
    await item.update({ stock_actual: Number(nuevo.toFixed(3)) }, { transaction });
    await AjusteInventario.create({
      insumo_id: esInsumo ? item.id : null,
      producto_id: esInsumo ? null : item.id,
      nombre_item: item.nombre,
      tipo,
      stock_anterior: anterior,
      stock_nuevo: nuevo,
      diferencia,
      costo_unitario: costo,
      valor: Number((diferencia * costo).toFixed(2)),
      motivo,
      usuario_id: req.usuario.id,
    }, { transaction });
    await registrarBitacora(req, 'ajuste_inventario', {
      entidad: esInsumo ? 'insumo' : 'producto',
      entidad_id: item.id,
      nivel: diferencia < 0 ? 'alerta' : 'info',
      detalle: { item: item.nombre, tipo, anterior, nuevo, valor: Number((diferencia * costo).toFixed(2)), motivo },
      transaction,
    });
    await transaction.commit();
    return { status: 200, cuerpo: item };
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    throw error;
  }
};

module.exports = { aplicarAjusteStock };