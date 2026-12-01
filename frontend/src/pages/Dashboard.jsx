import React from 'react';
import { Link } from 'react-router-dom';
import { Alert, Badge, Card, CardBody, CardTitle, Col, Row, Spinner, Table } from 'reactstrap';
import { DollarSign, Receipt, Award, AlertTriangle } from 'lucide-react';
import { dinero, hoyISO } from '../services/api';
import useApi from '../hooks/useApi';
import { useCaja } from '../context/CajaContext';
import { useAuth } from '../context/AuthContext';
import '../styles/dashboard.css';

// Agrupa las líneas de todas las facturas por producto y las ordena por unidades vendidas
const rankingProductos = (facturas) => {
  const porProducto = new Map();
  facturas.forEach((f) => f.detalles.forEach((d) => {
    const actual = porProducto.get(d.producto_id) || { nombre: d.nombre_producto, unidades: 0, total: 0 };
    actual.unidades += d.cantidad;
    actual.total += Number(d.subtotal_linea);
    porProducto.set(d.producto_id, actual);
  }));
  return [...porProducto.values()].sort((a, b) => b.unidades - a.unidades);
};

export default function Dashboard() {
  const { turno } = useCaja();
  const { user } = useAuth();
  const { datos: facturas, cargando, error } = useApi(
    `/facturacion?estado=emitida&fecha_inicio=${hoyISO()}T00:00:00`, []
  );
  const { datos: alertas } = useApi('/inventario/alertas', { total: 0, insumos: [], productos: [] });

  const totalVentas = facturas.reduce((acc, f) => acc + Number(f.total), 0);
  const ranking = rankingProductos(facturas);
  const estrella = ranking[0];

  const kpis = [
    { id: 'ventas', label: 'Ventas del día (c/IVA)', value: dinero(totalVentas), trend: `IVA: ${dinero(facturas.reduce((a, f) => a + Number(f.iva_monto), 0))}`, icon: DollarSign },
    { id: 'facturas', label: 'Facturas emitidas', value: facturas.length, trend: `Ticket prom. ${dinero(facturas.length ? totalVentas / facturas.length : 0)}`, icon: Receipt },
    { id: 'estrella', label: 'Producto estrella', value: estrella ? estrella.nombre : '—', trend: estrella ? `${estrella.unidades} unidades hoy` : 'Sin ventas hoy', icon: Award },
    { id: 'alertas', label: 'Alertas de stock', value: alertas.total, trend: alertas.total ? 'Requieren reposición' : 'Inventario en orden', icon: AlertTriangle },
  ];

  return (
    <section>
      {error && <Alert fade={false} color="danger">{error}</Alert>}
      {!turno && ['cajero', 'administrador'].includes(user?.rol) && (
        <Alert fade={false} color="warning">
          No tenés un turno de caja abierto. <Link to="/caja">Abrir turno</Link> para poder cobrar ventas.
        </Alert>
      )}
      {user?.rol === 'cajero' && <p className="small text-mocha">Las cifras de ventas muestran solo tus facturas.</p>}

      <div className="kpi-grid">
        {kpis.map(({ id, label, value, trend, icon: Icono }) => (
          <article key={id} className="kpi-card">
            <div>
              <div className="kpi-label">{label}</div>
              <div className="kpi-value">{cargando ? <Spinner size="sm" /> : value}</div>
              <div className="kpi-trend">{trend}</div>
            </div>
            <div className="kpi-icon"><Icono size={22} /></div>
          </article>
        ))}
      </div>

      <Row className="g-4">
        <Col lg={7}>
          <Card className="erp-card h-100">
            <CardBody>
              <CardTitle tag="h2">Más vendidos hoy</CardTitle>
              {ranking.length === 0 ? (
                <p className="text-mocha mb-0">Todavía no hay ventas hoy. <Link to="/ventas">Ir al punto de venta</Link></p>
              ) : (
                <Table className="erp-table" responsive>
                  <thead><tr><th>#</th><th>Producto</th><th className="num">Unidades</th><th className="num">Vendido</th></tr></thead>
                  <tbody>
                    {ranking.slice(0, 8).map((p, i) => (
                      <tr key={p.nombre}>
                        <td>{i + 1}</td>
                        <td>{p.nombre}</td>
                        <td className="num">{p.unidades}</td>
                        <td className="num">{dinero(p.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Col>

        <Col lg={5}>
          <Card className="erp-card h-100">
            <CardBody>
              <CardTitle tag="h2">Alertas de stock mínimo</CardTitle>
              {alertas.total === 0 ? (
                <p className="text-mocha mb-0">Ningún insumo ni producto está bajo su mínimo.</p>
              ) : (
                <Table className="erp-table" size="sm" responsive>
                  <thead><tr><th>Ítem</th><th className="num">Actual</th><th className="num">Mínimo</th></tr></thead>
                  <tbody>
                    {alertas.insumos.map((i) => (
                      <tr key={`i-${i.id}`}>
                        <td>{i.nombre} <Badge color="secondary" pill>insumo</Badge></td>
                        <td className="num diferencia-neg">{Number(i.stock_actual)} {i.unidad_medida}</td>
                        <td className="num">{Number(i.stock_minimo)} {i.unidad_medida}</td>
                      </tr>
                    ))}
                    {alertas.productos.map((p) => (
                      <tr key={`p-${p.id}`}>
                        <td>{p.nombre} <Badge color="primary" pill>reventa</Badge></td>
                        <td className="num diferencia-neg">{Number(p.stock_actual)}</td>
                        <td className="num">{Number(p.stock_minimo)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
              {alertas.total > 0 && <Link to="/compras" className="small">Registrar una compra →</Link>}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </section>
  );
}
