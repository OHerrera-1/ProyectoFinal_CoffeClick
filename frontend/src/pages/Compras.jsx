import React, { useState } from 'react';
import {
  Alert, Badge, Button, Card, CardBody, CardTitle, Col, Form, Input, Label, Modal, ModalBody,
  ModalFooter, ModalHeader, Nav, NavItem, NavLink, Row, Spinner, TabContent, TabPane, Table,
} from 'reactstrap';
import { api, dinero, fechaCorta, hoyISO } from '../services/api';
import useApi from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';

const IVA_PCT = 13;
// "item" guarda "i:<id>" para insumos o "p:<id>" para productos de reventa
const LINEA_VACIA = { item: '', cantidad: '', costo_unitario: '' };
const PESTANAS = [
  { id: 'registrar', titulo: 'Registrar compra', soloAdmin: true },
  { id: 'historial', titulo: 'Historial y costos' },
  { id: 'cuentas', titulo: 'Cuentas por pagar' },
  { id: 'proveedores', titulo: 'Proveedores' },
];

// El propietario consulta compras y proveedores pero no los modifica
const useEsAdmin = () => useAuth().user?.rol === 'administrador';

export default function Compras() {
  const esAdmin = useEsAdmin();
  const [pestana, setPestana] = useState(esAdmin ? 'registrar' : 'historial');
  // Al registrar una compra o un abono, se fuerza la recarga de las otras pestañas
  const [version, setVersion] = useState(0);
  const cambio = () => setVersion((v) => v + 1);

  return (
    <section>
      <div className="erp-header">
        <div>
          <h1>Compras y proveedores</h1>
          <p>Facturas de compra de insumos, inventario, cuentas por pagar y costos.</p>
        </div>
      </div>

      <Nav tabs className="erp-tabs">
        {PESTANAS.filter((p) => esAdmin || !p.soloAdmin).map((p) => (
          <NavItem key={p.id}>
            <NavLink active={pestana === p.id} onClick={() => setPestana(p.id)}>{p.titulo}</NavLink>
          </NavItem>
        ))}
      </Nav>

      <TabContent activeTab={pestana}>
        <TabPane tabId="registrar">
          {pestana === 'registrar' && <RegistrarCompra onRegistrada={cambio} />}
        </TabPane>
        <TabPane tabId="historial">
          {pestana === 'historial' && <HistorialCompras key={version} onCambio={cambio} />}
        </TabPane>
        <TabPane tabId="cuentas">
          {pestana === 'cuentas' && <CuentasPorPagar key={version} onCambio={cambio} />}
        </TabPane>
        <TabPane tabId="proveedores">
          {pestana === 'proveedores' && <Proveedores />}
        </TabPane>
      </TabContent>
    </section>
  );
}

// ---------------- Registrar compra ----------------
function RegistrarCompra({ onRegistrada }) {
  const { datos: proveedores } = useApi('/compras/proveedores', []);
  const { datos: insumos } = useApi('/inventario/insumos', []);
  const { datos: reventa } = useApi('/inventario/productos?tipo=reventa', []);
  // Catálogo comprable: insumos (en su unidad) y productos de reventa (por unidad)
  const catalogo = [
    ...insumos.map((i) => ({ clave: `i:${i.id}`, nombre: i.nombre, unidad: i.unidad_medida, costo: i.costo_unitario })),
    ...reventa.map((p) => ({ clave: `p:${p.id}`, nombre: p.nombre, unidad: 'unidad', costo: p.costo_unitario })),
  ];
  const [encabezado, setEncabezado] = useState({
    proveedor_id: '', numero_documento: '', fecha_compra: hoyISO(), condicion: 'credito', aplica_iva: true,
  });
  const [lineas, setLineas] = useState([{ ...LINEA_VACIA }]);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');

  const actualizarLinea = (indice, campo, valor) => {
    setLineas((actual) => actual.map((l, i) => (i === indice ? { ...l, [campo]: valor } : l)));
  };

  // Al elegir un ítem, se propone su costo promedio actual como costo unitario
  const elegirItem = (indice, clave) => {
    const item = catalogo.find((c) => c.clave === clave);
    setLineas((actual) => actual.map((l, i) => (i === indice
      ? { ...l, item: clave, costo_unitario: item && Number(item.costo) > 0 ? Number(item.costo) : '' }
      : l)));
  };

  // Vista previa con la misma regla del backend (centavos y 13% sobre el subtotal)
  const subtotalC = lineas.reduce((acc, l) => acc + Math.round(Number(l.cantidad || 0) * Number(l.costo_unitario || 0) * 100), 0);
  const ivaC = encabezado.aplica_iva ? Math.round((subtotalC * IVA_PCT) / 100) : 0;

  const registrar = async (evento) => {
    evento.preventDefault();
    setError('');
    setResultado(null);

    const items = lineas
      .filter((l) => l.item)
      .map((l) => {
        const [tipo, id] = l.item.split(':');
        return {
          [tipo === 'i' ? 'insumo_id' : 'producto_id']: Number(id),
          cantidad: Number(l.cantidad),
          costo_unitario: Number(l.costo_unitario),
        };
      });
    if (items.length === 0) return setError('Agregá al menos un ítem a la compra.');

    setEnviando(true);
    try {
      const compra = await api.post('/compras', { ...encabezado, proveedor_id: Number(encabezado.proveedor_id), items });
      setResultado(compra);
      setLineas([{ ...LINEA_VACIA }]);
      setEncabezado((e) => ({ ...e, numero_documento: '' }));
      onRegistrada();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  const unidad = (clave) => catalogo.find((c) => c.clave === clave)?.unidad || '';

  return (
    <Card className="erp-card">
      <CardBody>
        {error && <Alert fade={false} color="danger">{error}</Alert>}
        {resultado && (
          <Alert fade={false} color="success" toggle={() => setResultado(null)}>
            Compra #{resultado.id} registrada por {dinero(resultado.total)}. El inventario se actualizó
            {resultado.condicion === 'credito' ? ` y se creó una cuenta por pagar con vencimiento ${fechaCorta(resultado.cuenta?.fecha_vencimiento)}.` : '.'}
          </Alert>
        )}
        {resultado?.alertas_costo?.length > 0 && (
          <Alert fade={false} color="warning">
            <strong>Alza de costos detectada:</strong>
            <ul className="mb-0 mt-1">
              {resultado.alertas_costo.map((a) => (
                <li key={a.item}>
                  {a.item}: ${a.costo_compra} vs. promedio ${a.costo_promedio} (+{a.alza_pct}%).
                  {a.mejor_alternativa && ` ${a.mejor_alternativa.proveedor} lo vendió a $${a.mejor_alternativa.costo_unitario}.`}
                </li>
              ))}
            </ul>
          </Alert>
        )}

        <Form onSubmit={registrar}>
          <Row className="g-3 mb-4">
            <Col md={4}>
              <Label className="form-label" for="proveedor">Proveedor</Label>
              <Input id="proveedor" type="select" required value={encabezado.proveedor_id}
                onChange={(e) => setEncabezado({ ...encabezado, proveedor_id: e.target.value })}>
                <option value="">Seleccionar...</option>
                {proveedores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </Input>
            </Col>
            <Col md={3}>
              <Label className="form-label" for="documento">N.º de factura / CCF</Label>
              <Input id="documento" required value={encabezado.numero_documento}
                onChange={(e) => setEncabezado({ ...encabezado, numero_documento: e.target.value })} />
            </Col>
            <Col md={2}>
              <Label className="form-label" for="fecha">Fecha</Label>
              <Input id="fecha" type="date" value={encabezado.fecha_compra}
                onChange={(e) => setEncabezado({ ...encabezado, fecha_compra: e.target.value })} />
            </Col>
            <Col md={2}>
              <Label className="form-label" for="condicion">Condición</Label>
              <Input id="condicion" type="select" value={encabezado.condicion}
                onChange={(e) => setEncabezado({ ...encabezado, condicion: e.target.value })}>
                <option value="credito">Crédito</option>
                <option value="contado">Contado</option>
              </Input>
            </Col>
            <Col md={1} className="d-flex align-items-end">
              <div className="form-check mb-2">
                <Input id="iva" type="checkbox" className="form-check-input" checked={encabezado.aplica_iva}
                  onChange={(e) => setEncabezado({ ...encabezado, aplica_iva: e.target.checked })} />
                <Label for="iva" className="form-check-label">IVA</Label>
              </div>
            </Col>
          </Row>

          <Table className="erp-table mb-3" responsive>
            <thead>
              <tr><th>Insumo o producto</th><th style={{ width: 170 }}>Cantidad</th><th style={{ width: 170 }}>Costo unit. sin IVA</th><th className="num">Subtotal</th><th /></tr>
            </thead>
            <tbody>
              {lineas.map((linea, indice) => (
                 
                <tr key={indice}>
                  <td>
                    <Input type="select" aria-label="Insumo o producto" value={linea.item} onChange={(e) => elegirItem(indice, e.target.value)}>
                      <option value="">Seleccionar...</option>
                      <optgroup label="Insumos">
                        {insumos.map((i) => <option key={i.id} value={`i:${i.id}`}>{i.nombre} ({i.unidad_medida})</option>)}
                      </optgroup>
                      <optgroup label="Productos de reventa">
                        {reventa.map((p) => <option key={p.id} value={`p:${p.id}`}>{p.nombre}</option>)}
                      </optgroup>
                    </Input>
                  </td>
                  <td>
                    <div className="input-group">
                      <Input type="number" min="0.001" step="0.001" aria-label="Cantidad" value={linea.cantidad}
                        onChange={(e) => actualizarLinea(indice, 'cantidad', e.target.value)} />
                      <span className="input-group-text">{unidad(linea.item) || '—'}</span>
                    </div>
                  </td>
                  <td>
                    <Input type="number" min="0" step="0.0001" aria-label="Costo unitario" value={linea.costo_unitario}
                      onChange={(e) => actualizarLinea(indice, 'costo_unitario', e.target.value)} />
                  </td>
                  <td className="num">{dinero(Number(linea.cantidad || 0) * Number(linea.costo_unitario || 0))}</td>
                  <td className="text-end">
                    <Button size="sm" color="danger" outline disabled={lineas.length === 1}
                      onClick={() => setLineas((a) => a.filter((_, i) => i !== indice))}>Quitar</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>

          <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
            <Button type="button" color="primary" outline onClick={() => setLineas((a) => [...a, { ...LINEA_VACIA }])}>
              + Agregar insumo
            </Button>
            <div className="text-end">
              <div>Subtotal: <strong>{dinero(subtotalC / 100)}</strong></div>
              <div>IVA crédito fiscal (13%): <strong>{dinero(ivaC / 100)}</strong></div>
              <div className="fs-5">Total: <strong>{dinero((subtotalC + ivaC) / 100)}</strong></div>
              <Button color="primary" className="mt-2" disabled={enviando}>
                {enviando ? <Spinner size="sm" /> : 'Registrar compra'}
              </Button>
            </div>
          </div>
        </Form>
      </CardBody>
    </Card>
  );
}

// ---------------- Historial y costos ----------------
function HistorialCompras({ onCambio }) {
  const esAdmin = useEsAdmin();
  const { datos: compras, cargando, error, recargar } = useApi('/compras', []);
  const { datos: costos } = useApi('/compras/reporte/costos');
  const [errorAccion, setErrorAccion] = useState('');

  const anular = async (compra) => {
    if (!window.confirm(`¿Anular la compra ${compra.numero_documento}? Se restará el stock que ingresó.`)) return;
    setErrorAccion('');
    try {
      await api.patch(`/compras/${compra.id}/anular`);
      recargar();
      onCambio();
    } catch (err) {
      setErrorAccion(err.message);
    }
  };

  return (
    <>
      {costos && (
        <Row className="g-3 mb-4">
          <Col md={3}><div className="erp-stat"><div className="label">Compras registradas</div><div className="value">{costos.cantidad_compras}</div></div></Col>
          <Col md={3}><div className="erp-stat"><div className="label">Costo sin IVA</div><div className="value">{dinero(costos.costo_sin_iva)}</div></div></Col>
          <Col md={3}><div className="erp-stat"><div className="label">IVA crédito fiscal</div><div className="value">{dinero(costos.iva_credito_fiscal)}</div></div></Col>
          <Col md={3}><div className="erp-stat"><div className="label">Total comprado</div><div className="value">{dinero(costos.total_compras)}</div></div></Col>
        </Row>
      )}
      <Card className="erp-card">
        <CardBody>
          {(error || errorAccion) && <Alert fade={false} color="danger">{error || errorAccion}</Alert>}
          {cargando ? <Spinner /> : (
            <Table className="erp-table" hover responsive>
              <thead>
                <tr><th>Fecha</th><th>Documento</th><th>Proveedor</th><th>Condición</th><th className="num">Total</th><th>Estado</th><th /></tr>
              </thead>
              <tbody>
                {compras.length === 0 && <tr><td colSpan={7} className="text-mocha">Todavía no hay compras.</td></tr>}
                {compras.map((c) => (
                  <tr key={c.id}>
                    <td>{fechaCorta(`${c.fecha_compra}T12:00:00`)}</td>
                    <td>{c.numero_documento}</td>
                    <td>{c.proveedor?.nombre}</td>
                    <td className="text-capitalize">{c.condicion}</td>
                    <td className="num">{dinero(c.total)}</td>
                    <td><Badge color={c.estado === 'anulada' ? 'secondary' : 'success'}>{c.estado}</Badge></td>
                    <td className="text-end">
                      {esAdmin && c.estado === 'registrada' && <Button size="sm" color="danger" outline onClick={() => anular(c)}>Anular</Button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </>
  );
}

// ---------------- Cuentas por pagar ----------------
const COLOR_ESTADO = { pendiente: 'warning', parcial: 'info', pagada: 'success', anulada: 'secondary' };

function CuentasPorPagar({ onCambio }) {
  const esAdmin = useEsAdmin();
  const { datos: cuentas, cargando, error, recargar } = useApi('/compras/cuentas-por-pagar', []);
  const { datos: resumen, recargar: recargarResumen } = useApi('/compras/cuentas-por-pagar/resumen');
  const [cuentaAbono, setCuentaAbono] = useState(null);
  const [abono, setAbono] = useState({ monto: '', metodo: 'transferencia', referencia: '' });
  const [errorAbono, setErrorAbono] = useState('');
  const hoy = hoyISO();

  const abrirAbono = (cuenta) => {
    setCuentaAbono(cuenta);
    setAbono({ monto: Number(cuenta.saldo).toFixed(2), metodo: 'transferencia', referencia: '' });
    setErrorAbono('');
  };

  const registrarAbono = async () => {
    try {
      await api.post(`/compras/cuentas-por-pagar/${cuentaAbono.id}/pagos`, { ...abono, monto: Number(abono.monto) });
      setCuentaAbono(null);
      recargar();
      recargarResumen();
      onCambio();
    } catch (err) {
      setErrorAbono(err.message);
    }
  };

  return (
    <>
      {resumen && (
        <Row className="g-3 mb-4">
          <Col md={4}><div className="erp-stat"><div className="label">Saldo pendiente</div><div className="value">{dinero(resumen.total_pendiente)}</div></div></Col>
          <Col md={4}><div className="erp-stat"><div className="label">Vencido</div><div className="value diferencia-neg">{dinero(resumen.total_vencido)}</div></div></Col>
          <Col md={4}><div className="erp-stat"><div className="label">Proveedores con saldo</div><div className="value">{resumen.por_proveedor.length}</div></div></Col>
        </Row>
      )}
      <Card className="erp-card">
        <CardBody>
          {error && <Alert fade={false} color="danger">{error}</Alert>}
          {cargando ? <Spinner /> : (
            <Table className="erp-table" hover responsive>
              <thead>
                <tr><th>Proveedor</th><th>Documento</th><th>Vence</th><th className="num">Monto</th><th className="num">Saldo</th><th>Estado</th><th /></tr>
              </thead>
              <tbody>
                {cuentas.length === 0 && <tr><td colSpan={7} className="text-mocha">No hay cuentas por pagar.</td></tr>}
                {cuentas.map((c) => {
                  const vencida = ['pendiente', 'parcial'].includes(c.estado) && c.fecha_vencimiento < hoy;
                  return (
                    <tr key={c.id}>
                      <td>{c.proveedor?.nombre}</td>
                      <td>{c.compra?.numero_documento}</td>
                      <td className={vencida ? 'diferencia-neg' : ''}>
                        {fechaCorta(`${c.fecha_vencimiento}T12:00:00`)}{vencida && ' (vencida)'}
                      </td>
                      <td className="num">{dinero(c.monto_total)}</td>
                      <td className="num"><strong>{dinero(c.saldo)}</strong></td>
                      <td><Badge color={COLOR_ESTADO[c.estado]}>{c.estado}</Badge></td>
                      <td className="text-end">
                        {esAdmin && ['pendiente', 'parcial'].includes(c.estado) && (
                          <Button size="sm" color="primary" onClick={() => abrirAbono(c)}>Abonar</Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>

      <Modal isOpen={Boolean(cuentaAbono)} toggle={() => setCuentaAbono(null)} centered>
        <ModalHeader toggle={() => setCuentaAbono(null)}>Abono a {cuentaAbono?.proveedor?.nombre}</ModalHeader>
        <ModalBody>
          {errorAbono && <Alert fade={false} color="danger">{errorAbono}</Alert>}
          <p className="text-mocha">Saldo pendiente: <strong>{dinero(cuentaAbono?.saldo)}</strong></p>
          <Row className="g-3">
            <Col sm={6}>
              <Label className="form-label" for="abono-monto">Monto</Label>
              <Input id="abono-monto" type="number" min="0.01" step="0.01" value={abono.monto}
                onChange={(e) => setAbono({ ...abono, monto: e.target.value })} />
            </Col>
            <Col sm={6}>
              <Label className="form-label" for="abono-metodo">Método</Label>
              <Input id="abono-metodo" type="select" value={abono.metodo} onChange={(e) => setAbono({ ...abono, metodo: e.target.value })}>
                <option value="transferencia">Transferencia</option>
                <option value="cheque">Cheque</option>
                <option value="efectivo">Efectivo</option>
                <option value="tarjeta">Tarjeta</option>
              </Input>
            </Col>
            <Col sm={12}>
              <Label className="form-label" for="abono-ref">Referencia (opcional)</Label>
              <Input id="abono-ref" value={abono.referencia} onChange={(e) => setAbono({ ...abono, referencia: e.target.value })} />
            </Col>
          </Row>
        </ModalBody>
        <ModalFooter>
          <Button color="secondary" outline onClick={() => setCuentaAbono(null)}>Cancelar</Button>
          <Button color="primary" onClick={registrarAbono}>Registrar abono</Button>
        </ModalFooter>
      </Modal>
    </>
  );
}

// ---------------- Proveedores ----------------
const PROVEEDOR_VACIO = { nombre: '', nit: '', nrc: '', telefono: '', email: '', dias_credito: 30 };

function Proveedores() {
  const esAdmin = useEsAdmin();
  const [verInactivos, setVerInactivos] = useState(false);
  const { datos: proveedores, cargando, error, recargar } = useApi(`/compras/proveedores${verInactivos ? '?solo_activos=false' : ''}`, []);
  const [formulario, setFormulario] = useState(PROVEEDOR_VACIO);
  const [editando, setEditando] = useState(null);
  const [errorForm, setErrorForm] = useState('');
  const [mensaje, setMensaje] = useState('');

  const guardar = async (evento) => {
    evento.preventDefault();
    setErrorForm('');
    setMensaje('');
    try {
      const datos = { ...formulario, dias_credito: Number(formulario.dias_credito) };
      if (editando) {
        await api.put(`/compras/proveedores/${editando}`, datos);
        setMensaje('Proveedor actualizado.');
      } else {
        // Si el proveedor ya existía y se había dado de baja, el backend lo reactiva con su historial
        const respuesta = await api.post('/compras/proveedores', datos);
        setMensaje(respuesta.reactivado
          ? `${respuesta.nombre} ya estaba registrado: se reactivó conservando su historial de compras.`
          : 'Proveedor agregado.');
      }
      setFormulario(PROVEEDOR_VACIO);
      setEditando(null);
      recargar();
    } catch (err) {
      setErrorForm(err.message);
    }
  };

  const editar = (p) => {
    setEditando(p.id);
    setFormulario({
      nombre: p.nombre, nit: p.nit || '', nrc: p.nrc || '', telefono: p.telefono || '', email: p.email || '', dias_credito: p.dias_credito,
    });
  };

  const darDeBaja = async (p) => {
    if (!window.confirm(`¿Dar de baja a ${p.nombre}? Su historial se conserva y puede reactivarse después.`)) return;
    try {
      await api.delete(`/compras/proveedores/${p.id}`);
      recargar();
    } catch (err) {
      setErrorForm(err.message);
    }
  };

  const reactivar = async (p) => {
    try {
      await api.patch(`/compras/proveedores/${p.id}/reactivar`);
      setMensaje(`${p.nombre} reactivado.`);
      recargar();
    } catch (err) {
      setErrorForm(err.message);
    }
  };

  const campo = (nombre, etiqueta, { md = 4, ...props } = {}) => (
    <Col md={md}>
      <Label className="form-label" for={`prov-${nombre}`}>{etiqueta}</Label>
      <Input id={`prov-${nombre}`} value={formulario[nombre]} {...props}
        onChange={(e) => setFormulario({ ...formulario, [nombre]: e.target.value })} />
    </Col>
  );

  return (
    <Row className="g-4">
      {esAdmin && (
        <Col lg={4}>
          <Card className="erp-card">
            <CardBody>
              <CardTitle tag="h2">{editando ? 'Editar proveedor' : 'Nuevo proveedor'}</CardTitle>
              {errorForm && <Alert fade={false} color="danger">{errorForm}</Alert>}
              {mensaje && <Alert fade={false} color="success">{mensaje}</Alert>}
              <Form onSubmit={guardar}>
                <Row className="g-3">
                  {campo('nombre', 'Nombre', { md: 12, required: true })}
                  {campo('nit', 'NIT', { md: 6, placeholder: '0614-010190-101-1' })}
                  {campo('nrc', 'NRC', { md: 6, placeholder: '123456-7' })}
                  {campo('telefono', 'Teléfono', { md: 6 })}
                  {campo('dias_credito', 'Días de crédito', { md: 6, type: 'number', min: 0 })}
                  {campo('email', 'Correo', { md: 12, type: 'email' })}
                </Row>
                <div className="d-flex gap-2 mt-3">
                  <Button color="primary">{editando ? 'Guardar cambios' : 'Agregar'}</Button>
                  {editando && <Button type="button" color="secondary" outline onClick={() => { setEditando(null); setFormulario(PROVEEDOR_VACIO); }}>Cancelar</Button>}
                </div>
              </Form>
            </CardBody>
          </Card>
        </Col>
      )}
      <Col lg={esAdmin ? 8 : 12}>
        <Card className="erp-card">
          <CardBody>
            <div className="form-check form-switch mb-3">
              <Input id="ver-inactivos" type="checkbox" className="form-check-input" checked={verInactivos} onChange={(e) => setVerInactivos(e.target.checked)} />
              <Label for="ver-inactivos" className="form-check-label">Mostrar proveedores dados de baja</Label>
            </div>
            {error && <Alert fade={false} color="danger">{error}</Alert>}
            {!esAdmin && errorForm && <Alert fade={false} color="danger">{errorForm}</Alert>}
            {cargando ? <Spinner /> : (
              <Table className="erp-table" hover responsive>
                <thead><tr><th>Nombre</th><th>NIT</th><th>NRC</th><th>Crédito</th><th>Estado</th><th /></tr></thead>
                <tbody>
                  {proveedores.map((p) => (
                    <tr key={p.id} className={p.es_activo ? '' : 'text-muted'}>
                      <td>{p.nombre}</td><td>{p.nit}</td><td>{p.nrc}</td><td>{p.dias_credito} días</td>
                      <td><Badge color={p.es_activo ? 'success' : 'secondary'}>{p.es_activo ? 'Activo' : 'De baja'}</Badge></td>
                      <td className="text-end text-nowrap">
                        {esAdmin && p.es_activo && (
                          <>
                            <Button size="sm" color="primary" outline className="me-2" onClick={() => editar(p)}>Editar</Button>
                            <Button size="sm" color="danger" outline onClick={() => darDeBaja(p)}>Baja</Button>
                          </>
                        )}
                        {esAdmin && !p.es_activo && (
                          <Button size="sm" color="success" outline onClick={() => reactivar(p)}>Reactivar</Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </CardBody>
        </Card>
      </Col>
    </Row>
  );
}
