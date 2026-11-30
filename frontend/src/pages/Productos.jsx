import React, { useState } from 'react';
import {
  Alert, Badge, Button, ButtonGroup, Card, CardBody, CardTitle, Col, Form, Input, Label, Modal,
  ModalBody, ModalFooter, ModalHeader, Row, Spinner, Table,
} from 'reactstrap';
import { api, dinero } from '../services/api';
import useApi from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';

const PRODUCTO_VACIO = { nombre: '', descripcion: '', tipo: 'elaborado', categoria: '', precio_venta: '', stock_actual: '', stock_minimo: '' };

// Costo de una receta = suma de (cantidad del insumo × costo unitario del insumo)
const costoReceta = (receta = []) => receta.reduce(
  (acc, r) => acc + Number(r.cantidad) * Number(r.insumo?.costo_unitario || 0), 0
);

// Precio de venta sin IVA, para calcular el margen real
const precioSinIva = (precio) => Number(precio) / 1.13;

export default function Productos() {
  // El barista consulta recetas y costos; solo el administrador cambia precios y recetas
  const esAdmin = useAuth().user?.rol === 'administrador';
  const [filtro, setFiltro] = useState('todos');
  const { datos: productos, cargando, error, recargar } = useApi('/inventario/productos', []);
  const { datos: insumos } = useApi('/inventario/insumos', []);
  const [formulario, setFormulario] = useState(PRODUCTO_VACIO);
  const [editando, setEditando] = useState(null);
  const [errorForm, setErrorForm] = useState('');
  const [productoReceta, setProductoReceta] = useState(null);

  const visibles = productos.filter((p) => filtro === 'todos' || p.tipo === filtro);
  const totalElaborados = productos.filter((p) => p.tipo === 'elaborado').length;

  const guardar = async (evento) => {
    evento.preventDefault();
    setErrorForm('');
    try {
      const datos = {
        ...formulario,
        precio_venta: Number(formulario.precio_venta),
        stock_actual: formulario.tipo === 'reventa' ? Number(formulario.stock_actual || 0) : undefined,
        stock_minimo: formulario.tipo === 'reventa' ? Number(formulario.stock_minimo || 0) : undefined,
      };
      if (editando) await api.put(`/inventario/productos/${editando}`, datos);
      else await api.post('/inventario/productos', datos);
      setFormulario(PRODUCTO_VACIO);
      setEditando(null);
      recargar();
    } catch (err) {
      setErrorForm(err.message);
    }
  };

  const editar = (p) => {
    setEditando(p.id);
    setFormulario({
      nombre: p.nombre, descripcion: p.descripcion || '', tipo: p.tipo, categoria: p.categoria || '',
      precio_venta: p.precio_venta, stock_actual: p.stock_actual ?? '', stock_minimo: p.stock_minimo ?? '',
    });
  };

  const desactivar = async (p) => {
    if (!window.confirm(`¿Quitar "${p.nombre}" del menú?`)) return;
    try {
      await api.delete(`/inventario/productos/${p.id}`);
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
          <h1>Menú y recetas</h1>
          <p>
            Productos elaborados (descuentan insumos por receta) y de reventa (descuentan su propio stock).
            Menú actual: <strong>{totalElaborados}</strong> productos elaborados.
          </p>
        </div>
        <ButtonGroup>
          {[['todos', 'Todos'], ['elaborado', 'Elaborados'], ['reventa', 'Reventa']].map(([valor, texto]) => (
            <Button key={valor} color="primary" outline={filtro !== valor} onClick={() => setFiltro(valor)}>{texto}</Button>
          ))}
        </ButtonGroup>
      </div>

      <Row className="g-4">
        {esAdmin && (
        <Col lg={4}>
          <Card className="erp-card">
            <CardBody>
              <CardTitle tag="h2">{editando ? 'Editar producto' : 'Nuevo producto'}</CardTitle>
              {errorForm && <Alert fade={false} color="danger">{errorForm}</Alert>}
              <Form onSubmit={guardar}>
                <Row className="g-3">
                  <Col md={12}>
                    <Label className="form-label" for="prod-nombre">Nombre</Label>
                    <Input id="prod-nombre" required value={formulario.nombre} onChange={cambiar('nombre')} />
                  </Col>
                  <Col md={6}>
                    <Label className="form-label" for="prod-tipo">Tipo</Label>
                    <Input id="prod-tipo" type="select" disabled={Boolean(editando)} value={formulario.tipo} onChange={cambiar('tipo')}>
                      <option value="elaborado">Elaborado</option>
                      <option value="reventa">Reventa</option>
                    </Input>
                  </Col>
                  <Col md={6}>
                    <Label className="form-label" for="prod-precio">Precio (con IVA)</Label>
                    <Input id="prod-precio" type="number" min="0.01" step="0.01" required value={formulario.precio_venta} onChange={cambiar('precio_venta')} />
                  </Col>
                  <Col md={12}>
                    <Label className="form-label" for="prod-cat">Categoría</Label>
                    <Input id="prod-cat" value={formulario.categoria} onChange={cambiar('categoria')} />
                  </Col>
                  {formulario.tipo === 'reventa' && (
                    <>
                      {!editando && (
                        <Col md={6}>
                          <Label className="form-label" for="prod-stock">Stock inicial</Label>
                          <Input id="prod-stock" type="number" min="0" value={formulario.stock_actual} onChange={cambiar('stock_actual')} />
                        </Col>
                      )}
                      <Col md={6}>
                        <Label className="form-label" for="prod-min">Stock mínimo</Label>
                        <Input id="prod-min" type="number" min="0" value={formulario.stock_minimo} onChange={cambiar('stock_minimo')} />
                      </Col>
                    </>
                  )}
                  <Col md={12}>
                    <Label className="form-label" for="prod-desc">Descripción</Label>
                    <Input id="prod-desc" type="textarea" rows={2} value={formulario.descripcion} onChange={cambiar('descripcion')} />
                  </Col>
                </Row>
                {formulario.tipo === 'elaborado' && !editando && (
                  <p className="text-mocha small mt-2 mb-0">Después de crearlo, configurá su receta con el botón “Receta”.</p>
                )}
                <div className="d-flex gap-2 mt-3">
                  <Button color="primary">{editando ? 'Guardar cambios' : 'Crear producto'}</Button>
                  {editando && <Button type="button" color="secondary" outline onClick={() => { setEditando(null); setFormulario(PRODUCTO_VACIO); }}>Cancelar</Button>}
                </div>
              </Form>
            </CardBody>
          </Card>
        </Col>
        )}

        <Col lg={esAdmin ? 8 : 12}>
          <Card className="erp-card">
            <CardBody>
              {error && <Alert fade={false} color="danger">{error}</Alert>}
              {cargando ? <Spinner /> : (
                <Table className="erp-table" hover responsive>
                  <thead>
                    <tr><th>Producto</th><th>Tipo</th><th className="num">Precio</th><th className="num">Costo</th><th className="num">Margen</th><th /></tr>
                  </thead>
                  <tbody>
                    {visibles.map((p) => {
                      const costo = p.tipo === 'elaborado' ? costoReceta(p.receta) : null;
                      const margen = costo !== null ? ((precioSinIva(p.precio_venta) - costo) / precioSinIva(p.precio_venta)) * 100 : null;
                      return (
                        <tr key={p.id}>
                          <td>
                            <strong>{p.nombre}</strong>
                            <div className="small text-mocha">{p.categoria}</div>
                          </td>
                          <td>
                            <Badge color={p.tipo === 'elaborado' ? 'primary' : 'secondary'}>{p.tipo}</Badge>
                            {p.tipo === 'elaborado' && p.receta.length === 0 && <Badge color="danger" className="ms-1">sin receta</Badge>}
                          </td>
                          <td className="num">{dinero(p.precio_venta)}</td>
                          <td className="num">{costo !== null ? dinero(costo) : `Stock: ${Number(p.stock_actual)}`}</td>
                          <td className="num">{margen !== null && p.receta.length > 0 ? `${margen.toFixed(0)}%` : '—'}</td>
                          <td className="text-end text-nowrap">
                            {p.tipo === 'elaborado' && (
                              <Button size="sm" color="primary" className="me-2" onClick={() => setProductoReceta(p)}>Receta</Button>
                            )}
                            {esAdmin && (
                              <>
                                <Button size="sm" color="primary" outline className="me-2" onClick={() => editar(p)}>Editar</Button>
                                <Button size="sm" color="danger" outline onClick={() => desactivar(p)}>Quitar</Button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              )}
              <p className="text-mocha small mt-3 mb-0">El margen se calcula sobre el precio sin IVA (precio ÷ 1.13).</p>
            </CardBody>
          </Card>
        </Col>
      </Row>

      {productoReceta && (
        <EditorReceta
          producto={productoReceta}
          insumos={insumos}
          soloLectura={!esAdmin}
          onCerrar={() => setProductoReceta(null)}
          onGuardada={() => { setProductoReceta(null); recargar(); }}
        />
      )}
    </section>
  );
}

// ---------------- Editor de receta ----------------
function EditorReceta({ producto, insumos, soloLectura, onCerrar, onGuardada }) {
  const [ingredientes, setIngredientes] = useState(
    producto.receta.length > 0
      ? producto.receta.map((r) => ({ insumo_id: String(r.insumo_id), cantidad: Number(r.cantidad) }))
      : [{ insumo_id: '', cantidad: '' }]
  );
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const insumoPorId = (id) => insumos.find((i) => String(i.id) === String(id));
  const costo = ingredientes.reduce((acc, ing) => acc + Number(ing.cantidad || 0) * Number(insumoPorId(ing.insumo_id)?.costo_unitario || 0), 0);

  const actualizar = (indice, campo, valor) => setIngredientes((a) => a.map((ing, i) => (i === indice ? { ...ing, [campo]: valor } : ing)));

  const guardar = async () => {
    const validos = ingredientes.filter((ing) => ing.insumo_id && Number(ing.cantidad) > 0);
    const ids = validos.map((ing) => ing.insumo_id);
    if (validos.length === 0) return setError('La receta necesita al menos un insumo con cantidad mayor a 0.');
    if (new Set(ids).size !== ids.length) return setError('Hay insumos repetidos en la receta.');

    setGuardando(true);
    setError('');
    try {
      await api.put(`/inventario/productos/${producto.id}/receta`, {
        ingredientes: validos.map((ing) => ({ insumo_id: Number(ing.insumo_id), cantidad: Number(ing.cantidad) })),
      });
      onGuardada();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal isOpen toggle={onCerrar} size="lg" centered>
      <ModalHeader toggle={onCerrar}>Receta de {producto.nombre}</ModalHeader>
      <ModalBody>
        {error && <Alert fade={false} color="danger">{error}</Alert>}
        <p className="text-mocha">Cantidades por <strong>una</strong> unidad vendida. Al facturar se multiplican por la cantidad vendida.</p>
        <Table className="erp-table" responsive>
          <thead><tr><th>Insumo</th><th style={{ width: 200 }}>Cantidad</th><th className="num">Costo</th><th /></tr></thead>
          <tbody>
            {ingredientes.map((ing, indice) => {
              const insumo = insumoPorId(ing.insumo_id);
              return (
                 
                <tr key={indice}>
                  <td>
                    <Input type="select" aria-label="Insumo" value={ing.insumo_id} onChange={(e) => actualizar(indice, 'insumo_id', e.target.value)}>
                      <option value="">Seleccionar...</option>
                      {insumos.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
                    </Input>
                  </td>
                  <td>
                    <div className="input-group">
                      <Input type="number" min="0" step="0.001" aria-label="Cantidad" value={ing.cantidad} onChange={(e) => actualizar(indice, 'cantidad', e.target.value)} />
                      <span className="input-group-text">{insumo?.unidad_medida || '—'}</span>
                    </div>
                  </td>
                  <td className="num">{dinero(Number(ing.cantidad || 0) * Number(insumo?.costo_unitario || 0))}</td>
                  <td className="text-end">
                    <Button size="sm" color="danger" outline onClick={() => setIngredientes((a) => a.filter((_, i) => i !== indice))}>Quitar</Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <div className="d-flex justify-content-between align-items-center">
          <Button color="primary" outline onClick={() => setIngredientes((a) => [...a, { insumo_id: '', cantidad: '' }])}>+ Agregar insumo</Button>
          <div className="text-end">
            <div>Costo de la receta: <strong>{dinero(costo)}</strong></div>
            <div className="small text-mocha">Precio sin IVA: {dinero(precioSinIva(producto.precio_venta))}</div>
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button color="secondary" outline onClick={onCerrar}>Cancelar</Button>
        {!soloLectura && (
          <Button color="primary" disabled={guardando} onClick={guardar}>{guardando ? <Spinner size="sm" /> : 'Guardar receta'}</Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
