const { Bitacora } = require('../models');

// Registra una acción en la bitácora de auditoría.
// Si falla, no interrumpe la operación principal (solo se reporta en consola),
// excepto cuando va dentro de una transacción: ahí se guarda junto con la operación.
const registrarBitacora = async (req, accion, { entidad, entidad_id: entidadId, detalle, nivel = 'info', transaction } = {}) => {
  try {
    await Bitacora.create({
      usuario_id: req?.usuario?.id ?? null,
      usuario_nombre: req?.usuario?.nombre ?? null,
      accion,
      entidad,
      entidad_id: entidadId,
      detalle,
      nivel,
    }, { transaction });
  } catch (error) {
    if (transaction) throw error;
    console.error('No se pudo registrar en bitácora:', error.message);
  }
};

module.exports = { registrarBitacora };