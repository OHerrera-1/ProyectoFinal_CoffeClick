import React, { useEffect, useRef, useState } from 'react';
import { API_URL, authFetch } from '../services/api';
import { useAuth } from '../context/AuthContext';
import '../styles/ventas.css';


export default function Facturas() {
  // Solo el administrador (supervisor) puede anular; el cajero no anula sus propias ventas
  const { user } = useAuth();
  const puedeAnular = user?.rol === 'administrador';
  const [facturas, setFacturas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [facturaSeleccionada, setFacturaSeleccionada] = useState(null);

  const peticion = useRef(null);
  const [anulando, setAnulando] = useState(false);
const bloqueoAnulacion = useRef(false);

  async function cargarFacturas() {
    peticion.current?.abort();

    const controlador = new AbortController();
    peticion.current = controlador;

    setCargando(true);
    setError('');
    setFacturaSeleccionada(null);

    try {
      const respuesta = await authFetch(`${API_URL}/facturacion`, {
        signal: controlador.signal,
      });

      if (!respuesta.ok) {
        throw new Error(
          `No se pudieron consultar las facturas (${respuesta.status}).`
        );
      }

      const datos = await respuesta.json();

      if (!Array.isArray(datos)) {
        throw new Error('El servidor devolvió un formato inesperado.');
      }

      if (!controlador.signal.aborted) {
        setFacturas(datos);
      }
    } catch (err) {
      if (controlador.signal.aborted) return;

      setError(
        err instanceof TypeError
          ? 'No se pudo conectar con el backend. Verificá que esté encendido.'
          : err.message
      );
    } finally {
      if (!controlador.signal.aborted) {
        setCargando(false);
      }
    }
  }
async function anularFactura(factura) {
  if (bloqueoAnulacion.current || factura.estado === 'anulada') {
    return;
  }

  // La anulación queda en la bitácora con su motivo
  const motivo = window.prompt(
    `Motivo para anular la factura ${factura.numero_correlativo} (mínimo 10 caracteres):`
  );

  if (motivo === null) return;
  if (motivo.trim().length < 10) {
    setError('El motivo de la anulación debe tener al menos 10 caracteres.');
    return;
  }

  bloqueoAnulacion.current = true;
  setAnulando(true);
  setError('');

  try {
    const respuesta = await authFetch(
      `${API_URL}/facturacion/${factura.id}/anular`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ motivo: motivo.trim() }),
      }
    );

    const datos = await respuesta.json();

    if (!respuesta.ok) {
      throw new Error(datos.error || 'No se pudo anular la factura.');
    }

    await cargarFacturas();
  } catch (err) {
    setError(
      err instanceof TypeError
        ? 'No se pudo conectar con el backend.'
        : err.message
    );
  } finally {
    bloqueoAnulacion.current = false;
    setAnulando(false);
  }
}
  useEffect(() => {
    cargarFacturas();

    return () => peticion.current?.abort();
  }, []);

  return (
    <section className="ventas">
      <header className="ventas__encabezado">
        <h1>Historial de facturas</h1>
        <p>Consultá las facturas registradas en el sistema.</p>
      </header>

      <section className="ventas__panel">
        <button
          type="button"
          onClick={cargarFacturas}
          disabled={cargando}
        >
          {cargando ? 'Cargando...' : 'Actualizar facturas'}
        </button>

        {cargando ? (
          <p role="status">Consultando facturas...</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : facturas.length === 0 ? (
          <p>No hay facturas registradas.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Correlativo</th>
                  <th>Cliente</th>
                  <th>Tipo</th>
                  <th>Total</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>

              <tbody>
                {facturas.map((factura) => (
                  <tr key={factura.id}>
                    <td>{factura.numero_correlativo}</td>
                    <td>{factura.nombre_cliente}</td>
                    <td>{factura.tipo}</td>
                    <td>${Number(factura.total).toFixed(2)}</td>
                    <td>{factura.estado}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => setFacturaSeleccionada(factura)}
                      >
                        Ver detalle
                      </button>
                      {puedeAnular && (
                        <button
                          type="button"
                          onClick={() => anularFactura(factura)}
                          disabled={anulando || cargando || factura.estado === 'anulada'}
                        >
                          {anulando ? 'Procesando...' : 'Anular factura'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {facturaSeleccionada && (
        <section className="ventas__panel">
          <h2>Detalle de factura</h2>

          <p>
            Correlativo: {facturaSeleccionada.numero_correlativo}
          </p>
          <p>Cliente: {facturaSeleccionada.nombre_cliente}</p>
          <p>Tipo: {facturaSeleccionada.tipo}</p>
          <p>Estado: {facturaSeleccionada.estado}</p>
          {facturaSeleccionada.motivo_anulacion && (
            <p>Motivo de anulación: {facturaSeleccionada.motivo_anulacion}</p>
          )}

          <ul>
            {(facturaSeleccionada.detalles || []).map((detalle) => (
              <li key={detalle.id}>
                {detalle.nombre_producto} × {detalle.cantidad}
                {' — '}
                ${Number(detalle.subtotal_linea).toFixed(2)}
              </li>
            ))}
          </ul>

          <p>
            Subtotal: $
            {Number(facturaSeleccionada.subtotal).toFixed(2)}
          </p>
          <p>
            IVA: $
            {Number(facturaSeleccionada.iva_monto).toFixed(2)}
          </p>
          <p>
            <strong>
              Total: $
              {Number(facturaSeleccionada.total).toFixed(2)}
            </strong>
          </p>
          {Number(facturaSeleccionada.propina) > 0 && (
            <p>Propina: ${Number(facturaSeleccionada.propina).toFixed(2)}</p>
          )}
          <ul>
            {(facturaSeleccionada.pagos || []).map((pago) => (
              <li key={pago.id}>
                {pago.metodo}
                {pago.tarjeta_ultimos4 ? ` ${pago.tarjeta_marca} •••• ${pago.tarjeta_ultimos4}` : ''}
                {pago.referencia ? ` (ref. ${pago.referencia})` : ''}
                {' — '}${Number(pago.monto).toFixed(2)}
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => setFacturaSeleccionada(null)}
          >
            Cerrar detalle
          </button>
        </section>
      )}
    </section>
  );
}