import React, { useState } from 'react';
import {
  Alert, Button, ButtonGroup, Col, Input, Label, Modal, ModalBody, ModalFooter, ModalHeader, Row, Spinner,
} from 'reactstrap';
import { api, dinero } from '../services/api';
import useApi from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import '../styles/inventario.css';

const INSUMO_VACIO = { nombre: '', unidad_medida: 'g', stock_actual: '', stock_minimo: '', costo_unitario: '' };

export default function Inventario() {
  const esAdmin = useAuth().user?.rol === 'administrador';
  const [vista, setVista] = useState('insumos'); // insumos | reventa
  const { datos: insumos, cargando: cargandoInsumos, error: errorInsumos, recargar: recargarInsumos } = useApi('/inventario/insumos', []);
  const { datos: reventa, cargando: cargandoReventa, error: errorReventa, recargar: recargarReventa } = useApi('/inventario/productos?tipo=reventa', []);
  const [busqueda, setBusqueda] = useState('');
  const [soloBajos, setSoloBajos] = useState(false);
  const [ajuste, setAjuste] = useState(null); // { item, tipo, cantidad }
  const [nuevo, setNuevo] = useState(null);
  const [errorModal, setErrorModal] = useState('');

  const lista = vista === 'insumos' ? insumos : reventa;
  const cargando = vista === 'insumos' ? cargandoInsumos : cargandoReventa;
  const error = vista === 'insumos' ? errorInsumos : errorReventa;

  const filtrados = lista.filter((item) => {
    const bajo = Number(item.stock_actual) <= Number(item.stock_minimo);
    return item.nombre.toLowerCase().includes(busqueda.trim().toLowerCase()) && (!soloBajos || bajo);
  });

  const guardarAjuste = async () => {
    setErrorModal('');
    const ruta = vista === 'insumos'
      ? `/inventario/insumos/${ajuste.item.id}/ajustar-stock`
      : `/inventario/productos/${ajuste.item.id}/ajustar-stock`;
    try {
      // El motivo es obligatorio: el ajuste queda en la bitácora y se valora como merma
      await api.patch(ruta, { tipo: ajuste.tipo, cantidad: Number(ajuste.cantidad), motivo: ajuste.motivo });
      setAjuste(null);
      if (vista === 'insumos') recargarInsumos(); else recargarReventa();
    } catch (err) {
      setErrorModal(err.message);
    }
  };

  const crearInsumo = async () => {
    setErrorModal('');
    try {
      await api.post('/inventario/insumos', {
        ...nuevo,
        stock_actual: Number(nuevo.stock_actual || 0),
        stock_minimo: Number(nuevo.stock_minimo || 0),
        costo_unitario: Number(nuevo.costo_unitario || 0),
      });
      setNuevo(null);
      recargarInsumos();
    } catch (err) {
      setErrorModal(err.message);
    }
  };

  const unidad = (item) => (vista === 'insumos' ? item.unidad_medida : 'u.');

  return (
    <section>
      <div className="section-header d-flex justify-content-between align-items-center flex-wrap gap-2">
        <h3>Control de inventario</h3>
        <div className="d-flex gap-2">
          <ButtonGroup>
            <Button color="primary" outline={vista !== 'insumos'} onClick={() => setVista('insumos')}>Insumos</Button>
            <Button color="primary" outline={vista !== 'reventa'} onClick={() => setVista('reventa')}>Productos de reventa</Button>
          </ButtonGroup>
          {vista === 'insumos' && esAdmin && (
            <Button color="success" onClick={() => { setNuevo({ ...INSUMO_VACIO }); setErrorModal(''); }}>+ Nuevo insumo</Button>
          )}
        </div>
      </div>

      <div className="inventory-toolbar">
        <input
          type="text"
          className="search-input"
          placeholder={vista === 'insumos' ? 'Buscar insumo (ej. café, leche, vasos)...' : 'Buscar producto...'}
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <select className="filter-select" value={soloBajos ? 'bajos' : 'todos'} onChange={(e) => setSoloBajos(e.target.value === 'bajos')}>
          <option value="todos">Todos</option>
          <option value="bajos">Solo stock bajo</option>
        </select>
      </div>

      {error && <Alert fade={false} color="danger">{error}</Alert>}

      <div className="table-card">
        {cargando ? <div className="p-4"><Spinner /></div> : (
          <table className="inventory-table">
            <thead>
              <tr>
                <th>{vista === 'insumos' ? 'Insumo' : 'Producto'}</th>
                <th>Stock actual</th>
                <th>Stock mínimo</th>
                <th>{vista === 'insumos' ? 'Costo unitario' : 'Precio venta'}</th>
                <th>Estado</th>
                <th>Ajuste</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.length === 0 && (
                <tr><td colSpan={6}>No hay elementos para mostrar.</td></tr>
              )}
              {filtrados.map((item) => {
                const bajoStock = Number(item.stock_actual) <= Number(item.stock_minimo);
                return (
                  <tr key={item.id}>
                    <td><strong>{item.nombre}</strong></td>
                    <td>{Number(item.stock_actual)} {unidad(item)}</td>
                    <td>{Number(item.stock_minimo)} {unidad(item)}</td>
                    <td>{vista === 'insumos' ? `$${Number(item.costo_unitario).toFixed(4)}` : dinero(item.precio_venta)}</td>
                    <td>
                      <span className={`status-pill ${bajoStock ? 'status-low' : 'status-ok'}`}>
                        {bajoStock ? 'Stock bajo' : 'Óptimo'}
                      </span>
                    </td>
                    <td>
                      <Button size="sm" color="primary" outline onClick={() => { setAjuste({ item, tipo: 'salida', cantidad: '', motivo: '' }); setErrorModal(''); }}>
                        Ajustar
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <p className="text-mocha small mt-3">
        Las compras registradas en el módulo de Compras suman stock automáticamente; las ventas lo descuentan por receta.
        Usá el ajuste manual solo para mermas o conteos físicos.
      </p>

      {/* Ajuste manual de stock */}
      <Modal isOpen={Boolean(ajuste)} toggle={() => setAjuste(null)} centered>
        <ModalHeader toggle={() => setAjuste(null)}>Ajustar stock: {ajuste?.item.nombre}</ModalHeader>
        <ModalBody>
          {errorModal && <Alert fade={false} color="danger">{errorModal}</Alert>}
          {ajuste && (
            <Row className="g-3">
              <Col sm={6}>
                <Label className="form-label" for="aj-tipo">Tipo</Label>
                <Input id="aj-tipo" type="select" value={ajuste.tipo} onChange={(e) => setAjuste({ ...ajuste, tipo: e.target.value })}>
                  <option value="entrada">Entrada (+)</option>
                  <option value="salida">Salida / merma (−)</option>
                  <option value="ajuste">Conteo físico (=)</option>
                </Input>
              </Col>
              <Col sm={6}>
                <Label className="form-label" for="aj-cant">Cantidad ({unidad(ajuste.item)})</Label>
                <Input id="aj-cant" type="number" min="0" step="0.001" value={ajuste.cantidad} onChange={(e) => setAjuste({ ...ajuste, cantidad: e.target.value })} />
              </Col>
              <Col sm={12}>
                <Label className="form-label" for="aj-motivo">Motivo (obligatorio)</Label>
                <Input id="aj-motivo" placeholder="Ej. leche vencida, vasos dañados, conteo semanal" value={ajuste.motivo}
                  onChange={(e) => setAjuste({ ...ajuste, motivo: e.target.value })} />
              </Col>
              <Col sm={12} className="text-mocha small">
                Stock actual: {Number(ajuste.item.stock_actual)} {unidad(ajuste.item)}. Las salidas se registran como pérdida en el reporte de ganancias.
              </Col>
            </Row>
          )}
        </ModalBody>
        <ModalFooter>
          <Button color="secondary" outline onClick={() => setAjuste(null)}>Cancelar</Button>
          <Button color="primary" onClick={guardarAjuste}>Guardar</Button>
        </ModalFooter>
      </Modal>

      {/* Nuevo insumo */}
      <Modal isOpen={Boolean(nuevo)} toggle={() => setNuevo(null)} centered>
        <ModalHeader toggle={() => setNuevo(null)}>Nuevo insumo</ModalHeader>
        <ModalBody>
          {errorModal && <Alert fade={false} color="danger">{errorModal}</Alert>}
          {nuevo && (
            <Row className="g-3">
              <Col sm={8}>
                <Label className="form-label" for="ni-nombre">Nombre</Label>
                <Input id="ni-nombre" value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} />
              </Col>
              <Col sm={4}>
                <Label className="form-label" for="ni-unidad">Unidad</Label>
                <Input id="ni-unidad" type="select" value={nuevo.unidad_medida} onChange={(e) => setNuevo({ ...nuevo, unidad_medida: e.target.value })}>
                  {['g', 'kg', 'ml', 'L', 'unidad'].map((u) => <option key={u} value={u}>{u}</option>)}
                </Input>
              </Col>
              <Col sm={4}>
                <Label className="form-label" for="ni-stock">Stock inicial</Label>
                <Input id="ni-stock" type="number" min="0" value={nuevo.stock_actual} onChange={(e) => setNuevo({ ...nuevo, stock_actual: e.target.value })} />
              </Col>
              <Col sm={4}>
                <Label className="form-label" for="ni-min">Stock mínimo</Label>
                <Input id="ni-min" type="number" min="0" value={nuevo.stock_minimo} onChange={(e) => setNuevo({ ...nuevo, stock_minimo: e.target.value })} />
              </Col>
              <Col sm={4}>
                <Label className="form-label" for="ni-costo">Costo por unidad</Label>
                <Input id="ni-costo" type="number" min="0" step="0.0001" value={nuevo.costo_unitario} onChange={(e) => setNuevo({ ...nuevo, costo_unitario: e.target.value })} />
              </Col>
            </Row>
          )}
        </ModalBody>
        <ModalFooter>
          <Button color="secondary" outline onClick={() => setNuevo(null)}>Cancelar</Button>
          <Button color="primary" onClick={crearInsumo}>Crear insumo</Button>
        </ModalFooter>
      </Modal>
    </section>
  );
}
