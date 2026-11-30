import React, { useState } from 'react';
import {
  Alert, Badge, Button, Card, CardBody, CardTitle, Col, Form, Input, Label, Row, Spinner, Table,
} from 'reactstrap';
import { api } from '../services/api';
import useApi from '../hooks/useApi';

const CLIENTE_VACIO = { nombre: '', tipo: 'consumidor_final', nit: '', nrc: '', direccion: '', telefono: '', email: '' };

export default function Clientes() {
  const [busqueda, setBusqueda] = useState('');
  const ruta = busqueda.trim() ? `/clientes?buscar=${encodeURIComponent(busqueda.trim())}` : '/clientes';
  const { datos: clientes, cargando, error, recargar } = useApi(ruta, []);
  const [formulario, setFormulario] = useState(CLIENTE_VACIO);
  const [editando, setEditando] = useState(null);
  const [errorForm, setErrorForm] = useState('');
  const [mensaje, setMensaje] = useState('');

  const esContribuyente = formulario.tipo === 'juridico';

  const guardar = async (evento) => {
    evento.preventDefault();
    setErrorForm('');
    setMensaje('');
    try {
      if (editando) await api.put(`/clientes/${editando}`, formulario);
      else await api.post('/clientes', formulario);
      setMensaje(editando ? 'Cliente actualizado.' : 'Cliente registrado.');
      setFormulario(CLIENTE_VACIO);
      setEditando(null);
      recargar();
    } catch (err) {
      setErrorForm(err.message);
    }
  };

  const editar = (cliente) => {
    setEditando(cliente.id);
    setFormulario(Object.fromEntries(Object.keys(CLIENTE_VACIO).map((k) => [k, cliente[k] || CLIENTE_VACIO[k]])));
  };

  const darDeBaja = async (cliente) => {
    if (!window.confirm(`¿Dar de baja a ${cliente.nombre}? Sus facturas se conservan.`)) return;
    try {
      await api.delete(`/clientes/${cliente.id}`);
      recargar();
    } catch (err) {
      setErrorForm(err.message);
    }
  };

  const cambiar = (campo) => (e) => setFormulario({ ...formulario, [campo]: e.target.value });

  return (
    <section>
      <div className="erp-header">
        <div>
          <h1>Clientes</h1>
          <p>Los clientes contribuyentes (con NIT y NRC) pueden recibir Comprobante de Crédito Fiscal.</p>
        </div>
      </div>

      <Row className="g-4">
        <Col lg={4}>
          <Card className="erp-card">
            <CardBody>
              <CardTitle tag="h2">{editando ? 'Editar cliente' : 'Nuevo cliente'}</CardTitle>
              {errorForm && <Alert fade={false} color="danger">{errorForm}</Alert>}
              {mensaje && <Alert fade={false} color="success">{mensaje}</Alert>}
              <Form onSubmit={guardar}>
                <Row className="g-3">
                  <Col md={12}>
                    <Label className="form-label" for="cli-nombre">Nombre o razón social</Label>
                    <Input id="cli-nombre" required value={formulario.nombre} onChange={cambiar('nombre')} />
                  </Col>
                  <Col md={12}>
                    <Label className="form-label" for="cli-tipo">Tipo</Label>
                    <Input id="cli-tipo" type="select" value={formulario.tipo} onChange={cambiar('tipo')}>
                      <option value="consumidor_final">Consumidor final</option>
                      <option value="juridico">Contribuyente (CCF)</option>
                    </Input>
                  </Col>
                  <Col md={6}>
                    <Label className="form-label" for="cli-nit">NIT</Label>
                    <Input id="cli-nit" required={esContribuyente} placeholder="0614-010190-101-1" value={formulario.nit} onChange={cambiar('nit')} />
                  </Col>
                  <Col md={6}>
                    <Label className="form-label" for="cli-nrc">NRC</Label>
                    <Input id="cli-nrc" required={esContribuyente} placeholder="123456-7" value={formulario.nrc} onChange={cambiar('nrc')} />
                  </Col>
                  <Col md={12}>
                    <Label className="form-label" for="cli-dir">Dirección</Label>
                    <Input id="cli-dir" value={formulario.direccion} onChange={cambiar('direccion')} />
                  </Col>
                  <Col md={6}>
                    <Label className="form-label" for="cli-tel">Teléfono</Label>
                    <Input id="cli-tel" value={formulario.telefono} onChange={cambiar('telefono')} />
                  </Col>
                  <Col md={6}>
                    <Label className="form-label" for="cli-email">Correo</Label>
                    <Input id="cli-email" type="email" value={formulario.email} onChange={cambiar('email')} />
                  </Col>
                </Row>
                <div className="d-flex gap-2 mt-3">
                  <Button color="primary">{editando ? 'Guardar cambios' : 'Registrar'}</Button>
                  {editando && (
                    <Button type="button" color="secondary" outline onClick={() => { setEditando(null); setFormulario(CLIENTE_VACIO); }}>
                      Cancelar
                    </Button>
                  )}
                </div>
              </Form>
            </CardBody>
          </Card>
        </Col>

        <Col lg={8}>
          <Card className="erp-card">
            <CardBody>
              <Input type="search" className="mb-3" placeholder="Buscar por nombre, NIT o NRC..." aria-label="Buscar cliente"
                value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
              {error && <Alert fade={false} color="danger">{error}</Alert>}
              {cargando ? <Spinner /> : (
                <Table className="erp-table" hover responsive>
                  <thead><tr><th>Nombre</th><th>Tipo</th><th>NIT</th><th>NRC</th><th /></tr></thead>
                  <tbody>
                    {clientes.length === 0 && <tr><td colSpan={5} className="text-mocha">Sin resultados.</td></tr>}
                    {clientes.map((c) => (
                      <tr key={c.id}>
                        <td>{c.nombre}</td>
                        <td>
                          <Badge color={c.tipo === 'juridico' ? 'success' : 'secondary'}>
                            {c.tipo === 'juridico' ? 'Contribuyente' : 'Consumidor final'}
                          </Badge>
                        </td>
                        <td>{c.nit || '—'}</td>
                        <td>{c.nrc || '—'}</td>
                        <td className="text-end text-nowrap">
                          <Button size="sm" color="primary" outline className="me-2" onClick={() => editar(c)}>Editar</Button>
                          <Button size="sm" color="danger" outline onClick={() => darDeBaja(c)}>Baja</Button>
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
    </section>
  );
}
