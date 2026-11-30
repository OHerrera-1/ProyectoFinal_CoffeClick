import React, { useEffect, useState } from 'react';
import {
  Alert, Badge, Button, Card, CardBody, CardTitle, Col, Form, FormGroup, Input, Label,
  Modal, ModalBody, ModalFooter, ModalHeader, Row, Spinner, Table,
} from 'reactstrap';
import { EyeOff } from 'lucide-react';
import { api, dinero, etiquetaMetodo, fechaHora, METODOS_PAGO } from '../services/api';
import useApi from '../hooks/useApi';
import { useCaja } from '../context/CajaContext';
import { useAuth } from '../context/AuthContext';

const CONTEO_VACIO = { efectivo: '', tarjeta: '', bitcoin: '', chivo_wallet: '' };

export default function Caja() {
  const { user } = useAuth();
  const { turno, guardarTurno } = useCaja();
  const [mensaje, setMensaje] = useState(null); // { color, texto }
  const puedeOperar = ['cajero', 'administrador'].includes(user?.rol) && user?.empleado_id;

  return (
    <section>
      <div className="erp-header">
        <div>
          <h1>Caja y flujos</h1>
          <p>Apertura y cierre de turno, movimientos de efectivo y cuadre por método de pago.</p>
        </div>
        {turno && (
          <Badge color="success" pill className="px-3 py-2">
            Turno #{turno.id} abierto · {turno.cajero_nombre}
          </Badge>
        )}
      </div>

      {mensaje && (
        <Alert fade={false} color={mensaje.color} toggle={() => setMensaje(null)}>{mensaje.texto}</Alert>
      )}

      {puedeOperar && (turno
        ? <TurnoAbierto turno={turno} onCerrado={(texto, color) => { guardarTurno(null); setMensaje({ texto, color }); }} />
        : <AbrirTurno onAbierto={(t) => { guardarTurno(t); setMensaje({ color: 'success', texto: `Turno #${t.id} abierto.` }); }} />)}

      <HistorialTurnos recargarCuando={turno?.id} />
    </section>
  );
}

// ---------------- Apertura ----------------
// El turno siempre se abre a nombre del usuario de la sesión
function AbrirTurno({ onAbierto }) {
  const { user } = useAuth();
  const [monto, setMonto] = useState('50.00');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const abrir = async (evento) => {
    evento.preventDefault();
    setEnviando(true);
    setError('');
    try {
      onAbierto(await api.post('/caja/turnos/abrir', { monto_apertura: Number(monto) }));
    } catch (err) {
      // Si ya tenía un turno abierto (p. ej. en otra computadora), se retoma ese
      if (err.status === 409 && err.datos?.turno) onAbierto(err.datos.turno);
      else setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Card className="erp-card mb-4">
      <CardBody>
        <CardTitle tag="h2">Abrir turno</CardTitle>
        {error && <Alert fade={false} color="danger">{error}</Alert>}
        <Form onSubmit={abrir}>
          <Row className="g-3 align-items-end">
            <Col md={5}>
              <Label className="form-label">Cajero</Label>
              <Input value={user?.nombre || ''} disabled />
            </Col>
            <Col md={4}>
              <Label for="fondo" className="form-label">Fondo inicial en efectivo</Label>
              <Input id="fondo" type="number" min="0" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} />
            </Col>
            <Col md={3}>
              <Button color="primary" block disabled={enviando}>
                {enviando ? <Spinner size="sm" /> : 'Abrir turno'}
              </Button>
            </Col>
          </Row>
        </Form>
      </CardBody>
    </Card>
  );
}

// ---------------- Turno abierto ----------------
function TurnoAbierto({ turno, onCerrado }) {
  const { datos, cargando, error, recargar } = useApi(`/caja/turnos/${turno.id}`);
  const [movimiento, setMovimiento] = useState({ tipo: 'egreso', concepto: '', monto: '' });
  const [conteo, setConteo] = useState(CONTEO_VACIO);
  const [errorAccion, setErrorAccion] = useState('');
  const [cuadre, setCuadre] = useState(null);

  const registrarMovimiento = async (evento) => {
    evento.preventDefault();
    setErrorAccion('');
    try {
      await api.post(`/caja/turnos/${turno.id}/movimientos`, { ...movimiento, monto: Number(movimiento.monto) });
      setMovimiento({ tipo: 'egreso', concepto: '', monto: '' });
      recargar();
    } catch (err) {
      setErrorAccion(err.message);
    }
  };

  const cerrar = async (evento) => {
    evento.preventDefault();
    if (!window.confirm('¿Cerrar el turno? Después no se podrán registrar más cobros en él.')) return;
    setErrorAccion('');
    try {
      const conteoNumerico = Object.fromEntries(
        Object.entries(conteo).map(([metodo, valor]) => [metodo, Number(valor || 0)])
      );
      setCuadre(await api.post(`/caja/turnos/${turno.id}/cerrar`, { conteo: conteoNumerico }));
    } catch (err) {
      setErrorAccion(err.message);
    }
  };

  if (cargando && !datos) return <Spinner className="mb-4" />;
  if (error) return <Alert fade={false} color="danger">{error}</Alert>;
  if (!datos) return null;

  const { resumen, movimientos } = datos;
  const ciego = Boolean(resumen.cierre_ciego);

  return (
    <>
      {errorAccion && <Alert fade={false} color="danger">{errorAccion}</Alert>}

      {ciego ? (
        <Alert fade={false} color="secondary" className="d-flex gap-2 align-items-start">
          <EyeOff size={20} className="flex-shrink-0 mt-1" />
          <div>
            <strong>Cierre ciego.</strong> Por control interno, el cajero no ve cuánto debería haber en caja.
            Al cerrar, contá el efectivo y revisá los comprobantes del POS y las billeteras; el sistema compara después.
          </div>
        </Alert>
      ) : (
        <Row className="g-3 mb-4">
          {[
            ['Fondo inicial', dinero(resumen.monto_apertura)],
            ['Ventas del turno', dinero(resumen.total_ventas)],
            ['Propinas', dinero(resumen.propinas)],
            ['Efectivo esperado', dinero(resumen.esperado.efectivo)],
          ].map(([etiqueta, valor]) => (
            <Col sm={6} lg={3} key={etiqueta}>
              <div className="erp-stat">
                <div className="label">{etiqueta}</div>
                <div className="value">{valor}</div>
              </div>
            </Col>
          ))}
        </Row>
      )}

      <Row className="g-4 mb-4">
        {!ciego && (
          <Col lg={6}>
            <Card className="erp-card h-100">
              <CardBody>
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <CardTitle tag="h2" className="mb-0">Cobros por método</CardTitle>
                  <Button size="sm" color="primary" outline onClick={recargar}>Actualizar</Button>
                </div>
                <Table className="erp-table" responsive>
                  <thead>
                    <tr><th>Método</th><th className="num">Cobrado</th><th className="num">Esperado en caja</th></tr>
                  </thead>
                  <tbody>
                    {METODOS_PAGO.map(({ valor, etiqueta }) => (
                      <tr key={valor}>
                        <td>{etiqueta}</td>
                        <td className="num">{dinero(resumen.ventas_por_metodo[valor])}</td>
                        <td className="num"><strong>{dinero(resumen.esperado[valor])}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
                <p className="text-mocha small mt-3 mb-0">
                  Efectivo esperado = fondo + cobros en efectivo (incluye propinas) + ingresos − egresos.
                  Los cobros de facturas anuladas ({dinero(resumen.pagos_de_facturas_anuladas)}) no cuentan.
                </p>
              </CardBody>
            </Card>
          </Col>
        )}

        <Col lg={ciego ? 12 : 6}>
          <Card className="erp-card h-100">
            <CardBody>
              <CardTitle tag="h2">Movimientos de efectivo</CardTitle>
              <Form onSubmit={registrarMovimiento} className="mb-3">
                <Row className="g-2">
                  <Col sm={3}>
                    <Input type="select" aria-label="Tipo de movimiento" value={movimiento.tipo}
                      onChange={(e) => setMovimiento({ ...movimiento, tipo: e.target.value })}>
                      <option value="egreso">Egreso</option>
                      <option value="ingreso">Ingreso</option>
                    </Input>
                  </Col>
                  <Col sm={5}>
                    <Input placeholder="Concepto (ej. compra de hielo)" aria-label="Concepto" value={movimiento.concepto}
                      onChange={(e) => setMovimiento({ ...movimiento, concepto: e.target.value })} />
                  </Col>
                  <Col sm={2}>
                    <Input type="number" min="0.01" step="0.01" placeholder="$" aria-label="Monto" value={movimiento.monto}
                      onChange={(e) => setMovimiento({ ...movimiento, monto: e.target.value })} />
                  </Col>
                  <Col sm={2}><Button color="primary" block>Agregar</Button></Col>
                </Row>
              </Form>
              {movimientos.length === 0 ? (
                <p className="text-mocha mb-0">Sin movimientos en este turno.</p>
              ) : (
                <Table className="erp-table" size="sm" responsive>
                  <tbody>
                    {movimientos.map((m) => (
                      <tr key={m.id}>
                        <td>{fechaHora(m.created_at)}</td>
                        <td>{m.concepto}</td>
                        <td className={`num ${m.tipo === 'egreso' ? 'diferencia-neg' : ''}`}>
                          {m.tipo === 'egreso' ? '−' : '+'}{dinero(m.monto)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
              <p className="text-mocha small mt-2 mb-0">Los retiros grandes requieren un administrador y todo queda en la bitácora.</p>
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Card className="erp-card mb-4">
        <CardBody>
          <CardTitle tag="h2">Cerrar turno y cuadrar</CardTitle>
          <p className="text-mocha">Ingresá lo que realmente hay en caja y lo que reportan el POS de tarjetas y las billeteras.</p>
          <Form onSubmit={cerrar}>
            <Row className="g-3 align-items-end">
              {METODOS_PAGO.map(({ valor, etiqueta }) => (
                <Col sm={6} lg={2} key={valor}>
                  <FormGroup className="mb-0">
                    <Label for={`conteo-${valor}`} className="form-label">{etiqueta} contado</Label>
                    <Input id={`conteo-${valor}`} type="number" min="0" step="0.01" placeholder="0.00"
                      value={conteo[valor]} onChange={(e) => setConteo({ ...conteo, [valor]: e.target.value })} />
                  </FormGroup>
                </Col>
              ))}
              <Col lg={4}>
                <Button color="success" block>Cerrar turno</Button>
              </Col>
            </Row>
          </Form>
        </CardBody>
      </Card>

      <Modal isOpen={Boolean(cuadre)} centered>
        <ModalHeader>{cuadre?.mensaje}</ModalHeader>
        <ModalBody>
          {cuadre && (
            <Table className="erp-table" responsive>
              <thead>
                <tr><th>Método</th><th className="num">Esperado</th><th className="num">Contado</th><th className="num">Diferencia</th></tr>
              </thead>
              <tbody>
                {Object.keys(cuadre.cuadre.esperado).map((metodo) => {
                  const dif = cuadre.cuadre.diferencia[metodo];
                  return (
                    <tr key={metodo}>
                      <td>{etiquetaMetodo(metodo)}</td>
                      <td className="num">{dinero(cuadre.cuadre.esperado[metodo])}</td>
                      <td className="num">{dinero(cuadre.cuadre.contado[metodo])}</td>
                      <td className={`num ${dif < 0 ? 'diferencia-neg' : dif > 0 ? 'diferencia-pos' : ''}`}>
                        {dif === 0 ? '—' : `${dif < 0 ? 'Faltan' : 'Sobran'} ${dinero(Math.abs(dif))}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </ModalBody>
        <ModalFooter>
          <Button color="primary" onClick={() => onCerrado(cuadre.mensaje, cuadre.turno.estado_cuadre === 'cuadrado' ? 'success' : 'warning')}>
            Aceptar
          </Button>
        </ModalFooter>
      </Modal>
    </>
  );
}

// ---------------- Historial ----------------
function HistorialTurnos({ recargarCuando }) {
  const { datos: turnos, cargando, error, recargar } = useApi('/caja/turnos', []);

  useEffect(() => { recargar(); }, [recargarCuando, recargar]);

  const diferenciaTotal = (t) => Object.values(t.cuadre?.diferencia || {}).reduce((a, b) => a + Number(b), 0);

  return (
    <Card className="erp-card">
      <CardBody>
        <CardTitle tag="h2">Historial de turnos</CardTitle>
        {error && <Alert fade={false} color="danger">{error}</Alert>}
        {cargando ? <Spinner /> : (
          <Table className="erp-table" hover responsive>
            <thead>
              <tr><th>#</th><th>Cajero</th><th>Apertura</th><th>Cierre</th><th className="num">Fondo</th><th className="num">Diferencia</th><th>Estado</th></tr>
            </thead>
            <tbody>
              {turnos.length === 0 && <tr><td colSpan={7} className="text-mocha">Todavía no hay turnos.</td></tr>}
              {turnos.map((t) => {
                const dif = diferenciaTotal(t);
                return (
                  <tr key={t.id}>
                    <td>{t.id}</td>
                    <td>{t.cajero_nombre || `Cajero ${t.cajero_id}`}</td>
                    <td>{fechaHora(t.fecha_apertura)}</td>
                    <td>{fechaHora(t.fecha_cierre)}</td>
                    <td className="num">{dinero(t.monto_apertura)}</td>
                    <td className={`num ${dif < 0 ? 'diferencia-neg' : ''}`}>{t.estado === 'cerrado' && dif !== 0 ? dinero(dif) : '—'}</td>
                    <td>
                      {t.estado === 'abierto'
                        ? <Badge color="primary">Abierto</Badge>
                        : <Badge color={t.estado_cuadre === 'cuadrado' ? 'success' : 'warning'}>
                            {t.estado_cuadre === 'cuadrado' ? 'Cuadrado' : 'Con diferencia'}
                          </Badge>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </CardBody>
    </Card>
  );
}
