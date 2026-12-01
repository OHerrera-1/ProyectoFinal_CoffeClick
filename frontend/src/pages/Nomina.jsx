import React, { useState } from 'react';
import {
  Alert, Badge, Button, Modal, ModalBody, ModalFooter, ModalHeader, Table,
} from 'reactstrap';
import { useAuth } from '../context/AuthContext';
import useApi from '../hooks/useApi';
import { api, dinero, fechaHora } from '../services/api';
import '../styles/ventas.css';

const RUTA_PLANILLAS = '/nomina/planillas';

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const ESTADOS = {
  generada: { texto: 'Generada', color: 'secondary' },
  pagada: { texto: 'Pagada', color: 'success' },
  anulada: { texto: 'Anulada', color: 'dark' },
};

function EstadoPlanilla({ estado }) {
  const { texto, color } = ESTADOS[estado];
  return <Badge color={color}>{texto}</Badge>;
}

export default function Nomina() {
  const { user } = useAuth();
  const esAdministrador = user.rol === 'administrador';

  const [periodo, setPeriodo] = useState(() => {
    const hoy = new Date();
    return {
      anio: hoy.getFullYear(),
      mes: hoy.getMonth() + 1,
      quincena: hoy.getDate() <= 15 ? 1 : 2,
    };
  });

  const {
    datos: planillas, setDatos: setPlanillas, cargando, error: errorLista, recargar,
  } = useApi(RUTA_PLANILLAS, []);

  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [detalle, setDetalle] = useState(null);
  const [boleta, setBoleta] = useState(null);

  async function ejecutar(operacion) {
    if (procesando) return;

    setProcesando(true);
    setError('');
    setMensaje('');

    try {
      await operacion();
    } catch (err) {
      setError(err.message);
    } finally {
      setProcesando(false);
    }
  }

  function actualizarPeriodo(evento) {
    const { name, value } = evento.target;
    setPeriodo((actual) => ({ ...actual, [name]: Number(value) }));
  }

  function cerrarDetalle() {
    setDetalle(null);
    setBoleta(null);
  }

  function generarPlanilla(evento) {
    evento.preventDefault();
    if (!window.confirm(`¿Generar la quincena ${periodo.quincena} de ${periodo.mes}/${periodo.anio}?`)) return;

    ejecutar(async () => {
      const planilla = await api.post(RUTA_PLANILLAS, periodo);
      setDetalle(planilla);
      await recargar();
    });
  }

  function verDetalle(id) {
    ejecutar(async () => {
      setDetalle(await api.get(`${RUTA_PLANILLAS}/${id}`));
    });
  }

  function cambiarEstado(planilla, accion, confirmacion) {
    if (!window.confirm(confirmacion)) return;

    ejecutar(async () => {
      const resultado = await api.patch(`${RUTA_PLANILLAS}/${planilla.id}/${accion}`);
      setPlanillas((actuales) => actuales.map((actual) => (
        actual.id === planilla.id ? resultado.planilla : actual
      )));
      setMensaje(resultado.mensaje);
    });
  }

  function eliminarPlanilla(planilla) {
    if (!window.confirm(
      `¿Eliminar definitivamente la quincena ${planilla.quincena} de ${planilla.mes}/${planilla.anio} y todas sus boletas?`,
    )) return;

    ejecutar(async () => {
      await api.delete(`${RUTA_PLANILLAS}/${planilla.id}`);
      setPlanillas((actuales) => actuales.filter((actual) => actual.id !== planilla.id));
      setMensaje('Planilla eliminada.');
    });
  }

  return (
    <section className="ventas">
      <header className="ventas__encabezado">
        <h1>Nómina y planillas</h1>
      </header>

      {error && <Alert fade={false} color="danger">{error}</Alert>}
      {mensaje && <Alert fade={false} color="success">{mensaje}</Alert>}

      {esAdministrador && (
        <section className="ventas__panel">
          <h2>Generar planilla</h2>
          <form className="ventas__datos" onSubmit={generarPlanilla}>
            <label htmlFor="nomina-anio">Año</label>
            <input
              id="nomina-anio"
              name="anio"
              type="number"
              min="2000"
              max="2100"
              step="1"
              required
              value={periodo.anio || ''}
              onChange={actualizarPeriodo}
            />

            <label htmlFor="nomina-mes">Mes</label>
            <select id="nomina-mes" name="mes" value={periodo.mes} onChange={actualizarPeriodo}>
              {MESES.map((mes, indice) => <option key={mes} value={indice + 1}>{mes}</option>)}
            </select>

            <label htmlFor="nomina-quincena">Quincena</label>
            <select
              id="nomina-quincena"
              name="quincena"
              value={periodo.quincena}
              onChange={actualizarPeriodo}
            >
              <option value="1">Primera: del 1 al 15</option>
              <option value="2">Segunda: del 16 al fin de mes</option>
            </select>

            <Button color="primary" type="submit" disabled={procesando}>
              Generar planilla
            </Button>
          </form>
        </section>
      )}

      <section className="ventas__panel">
        <h2>Historial de planillas</h2>
        <Button
          type="button"
          color="secondary"
          outline
          className="mb-3"
          onClick={recargar}
          disabled={cargando || procesando}
        >
          Actualizar planillas
        </Button>

        {cargando && <p role="status">Consultando planillas...</p>}
        {errorLista && <Alert fade={false} color="danger">{errorLista}</Alert>}
        {!cargando && !errorLista && planillas.length === 0 && <p>No hay planillas registradas.</p>}

        {!cargando && planillas.length > 0 && (
          <Table className="erp-table" responsive hover>
            <thead>
              <tr>
                <th>Período</th>
                <th>Quincena</th>
                <th>Total neto</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {planillas.map((planilla) => (
                <tr key={planilla.id}>
                  <td>{planilla.mes}/{planilla.anio}</td>
                  <td>{planilla.quincena}</td>
                  <td>{dinero(planilla.total_neto)}</td>
                  <td><EstadoPlanilla estado={planilla.estado} /></td>
                  <td>
                    <div className="d-flex flex-wrap gap-2">
                      <Button
                        type="button" size="sm" color="primary" outline
                        disabled={procesando}
                        onClick={() => verDetalle(planilla.id)}
                      >
                        Ver detalle
                      </Button>

                      {esAdministrador && planilla.estado === 'generada' && (
                        <>
                          <Button
                            type="button" size="sm" color="success" outline
                            disabled={procesando}
                            onClick={() => cambiarEstado(planilla, 'pagar', '¿Confirmás que esta planilla ya fue pagada?')}
                          >
                            Marcar pagada
                          </Button>
                          <Button
                            type="button" size="sm" color="secondary" outline
                            disabled={procesando}
                            onClick={() => cambiarEstado(planilla, 'anular', '¿Querés anular esta planilla?')}
                          >
                            Anular planilla
                          </Button>
                        </>
                      )}

                      {esAdministrador && (
                        <Button
                          type="button" size="sm" color="danger" outline
                          disabled={procesando}
                          onClick={() => eliminarPlanilla(planilla)}
                        >
                          Eliminar planilla
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </section>

      <Modal
        isOpen={Boolean(detalle)}
        toggle={cerrarDetalle}
        size="xl"
        scrollable
        labelledBy="nomina-detalle-titulo"
      >
        {detalle && (
          <>
            <ModalHeader id="nomina-detalle-titulo" toggle={cerrarDetalle}>
              {boleta ? 'Boleta de pago' : 'Detalle de planilla'}
            </ModalHeader>

            <ModalBody>
              <p>Quincena {detalle.quincena} · {detalle.fecha_inicio} al {detalle.fecha_fin}</p>
              <p>
                <EstadoPlanilla estado={detalle.estado} />
                {detalle.fecha_pago && (
                  <span className="ms-2">Fecha de pago {fechaHora(detalle.fecha_pago)}</span>
                )}
              </p>

              {boleta ? (
                <dl className="row mb-0">
                  <dt className="col-sm-6">Empleado</dt>
                  <dd className="col-sm-6">{boleta.nombre_empleado}</dd>
                  <dt className="col-sm-6">Cargo</dt>
                  <dd className="col-sm-6">{boleta.cargo}</dd>
                  <dt className="col-sm-6">Salario mensual</dt>
                  <dd className="col-sm-6">{dinero(boleta.salario_mensual)}</dd>
                  <dt className="col-sm-6">Días trabajados</dt>
                  <dd className="col-sm-6">{boleta.dias_trabajados}</dd>
                  <dt className="col-sm-6">Devengado</dt>
                  <dd className="col-sm-6">{dinero(boleta.devengado)}</dd>
                  <dt className="col-sm-6">ISSS</dt>
                  <dd className="col-sm-6">{dinero(boleta.isss)}</dd>
                  <dt className="col-sm-6">AFP</dt>
                  <dd className="col-sm-6">{dinero(boleta.afp)}</dd>
                  <dt className="col-sm-6">Renta</dt>
                  <dd className="col-sm-6">{dinero(boleta.renta)}</dd>
                  <dt className="col-sm-6">Total deducciones</dt>
                  <dd className="col-sm-6">{dinero(boleta.total_deducciones)}</dd>
                  <dt className="col-sm-6">Neto a pagar</dt>
                  <dd className="col-sm-6">{dinero(boleta.salario_neto)}</dd>
                </dl>
              ) : (
                <Table className="erp-table" responsive>
                  <thead>
                    <tr>
                      <th>Empleado</th>
                      <th>Devengado</th>
                      <th>ISSS</th>
                      <th>AFP</th>
                      <th>Renta</th>
                      <th>Deducciones</th>
                      <th>Neto</th>
                      <th>Boleta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detalle.detalles.length === 0 && (
                      <tr><td colSpan={8}>Esta planilla no tiene boletas.</td></tr>
                    )}
                    {detalle.detalles.map((fila) => (
                      <tr key={fila.id}>
                        <td>{fila.nombre_empleado}</td>
                        <td>{dinero(fila.devengado)}</td>
                        <td>{dinero(fila.isss)}</td>
                        <td>{dinero(fila.afp)}</td>
                        <td>{dinero(fila.renta)}</td>
                        <td>{dinero(fila.total_deducciones)}</td>
                        <td>{dinero(fila.salario_neto)}</td>
                        <td>
                          <Button
                            type="button" size="sm" color="primary" outline
                            onClick={() => setBoleta(fila)}
                          >
                            Ver boleta
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="fw-bold">
                      <th scope="row">Totales</th>
                      <td>{dinero(detalle.total_devengado)}</td>
                      <td>{dinero(detalle.total_isss)}</td>
                      <td>{dinero(detalle.total_afp)}</td>
                      <td>{dinero(detalle.total_renta)}</td>
                      <td>{dinero(detalle.total_deducciones)}</td>
                      <td>{dinero(detalle.total_neto)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </Table>
              )}
            </ModalBody>

            <ModalFooter>
              {boleta && (
                <Button type="button" color="primary" outline onClick={() => setBoleta(null)}>
                  Volver al detalle
                </Button>
              )}
              <Button type="button" color="secondary" onClick={cerrarDetalle}>
                Cerrar detalle
              </Button>
            </ModalFooter>
          </>
        )}
      </Modal>
    </section>
  );
}