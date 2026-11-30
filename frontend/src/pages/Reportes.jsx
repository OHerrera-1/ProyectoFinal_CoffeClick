import React, { useState } from 'react';
import {
  Alert, Badge, Button, ButtonGroup, Card, CardBody, CardTitle, Col, Row, Spinner, Table,
} from 'reactstrap';
import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ReferenceLine,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { AlertOctagon, AlertTriangle, Info, Lightbulb } from 'lucide-react';
import { dinero, hoyISO } from '../services/api';
import useApi from '../hooks/useApi';
import '../styles/reportes.css';

// Paleta de datos validada para daltonismo (categórica, en orden fijo) y tinta de gráficas
const SERIE = { ventas: '#2a78d6', costo: '#eb6834', utilidad: '#1baf7a', negativo: '#e34948' };
const TINTA = { grid: '#e1e0d9', eje: '#898781', texto: '#52514e' };

const PERIODOS = [
  { dias: 7, etiqueta: '7 días' },
  { dias: 30, etiqueta: '30 días' },
  { dias: 90, etiqueta: '90 días' },
];

const restarDias = (fechaISO, dias) => {
  const [y, m, d] = fechaISO.split('-').map(Number);
  const f = new Date(y, m - 1, d - dias);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
};

const diaCorto = (fecha) => new Date(`${fecha}T12:00:00`).toLocaleDateString('es-SV', { day: '2-digit', month: 'short' });
const ejeDinero = (v) => (Math.abs(v) >= 1000 ? `$${(v / 1000).toFixed(1)}k` : `$${v}`);

// Tooltip con el estilo de la app: los valores van en tinta de texto, el color solo en la muestra
function TooltipDinero({ active, payload, label, formatoEtiqueta }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="grafica-tooltip">
      <div className="grafica-tooltip__titulo">{formatoEtiqueta ? formatoEtiqueta(label) : label}</div>
      {payload.map((p) => (
        <div className="grafica-tooltip__fila" key={p.dataKey}>
          <span className="grafica-tooltip__muestra" style={{ background: p.color }} />
          <span>{p.name}</span>
          <strong>{dinero(p.value)}</strong>
        </div>
      ))}
    </div>
  );
}

const PRIORIDAD = {
  alta: { color: 'danger', icono: AlertOctagon, texto: 'Alta' },
  media: { color: 'warning', icono: AlertTriangle, texto: 'Media' },
  baja: { color: 'secondary', icono: Info, texto: 'Baja' },
};

const RIESGO = {
  alto: { color: 'danger', icono: AlertOctagon, texto: 'Alto' },
  medio: { color: 'warning', icono: AlertTriangle, texto: 'Medio' },
  bajo: { color: 'success', icono: Info, texto: 'Bajo' },
};

function Estado({ mapa, valor }) {
  const { color, icono: Icono, texto } = mapa[valor];
  return <Badge color={color} className="d-inline-flex align-items-center gap-1"><Icono size={12} />{texto}</Badge>;
}

export default function Reportes() {
  const [dias, setDias] = useState(30);
  const [verTabla, setVerTabla] = useState(false);
  // Se analizan días COMPLETOS (hasta ayer): el día en curso tiene pocas ventas y en la gráfica
  // parecería una caída. Lo de hoy se ve en el Dashboard.
  const hasta = restarDias(hoyISO(), 1);
  const desde = restarDias(hasta, dias - 1);
  const qs = `?desde=${desde}&hasta=${hasta}`;

  const { datos: er, cargando, error } = useApi(`/reportes/estado-resultados${qs}`);
  const { datos: productos } = useApi(`/reportes/productos${qs}`, []);
  const { datos: recomendaciones } = useApi(`/reportes/recomendaciones${qs}`);
  const { datos: proveedores } = useApi(`/reportes/proveedores${qs}`);
  const { datos: cajeros } = useApi(`/reportes/cajeros${qs}`, []);
  const { datos: propinas } = useApi(`/reportes/propinas${qs}`);

  const topProductos = productos.filter((p) => p.unidades > 0).slice(0, 10);

  return (
    <section className="reportes">
      <div className="erp-header">
        <div>
          <h1>Ganancias y evaluación</h1>
          <p>Últimos {dias} días completos ({diaCorto(desde)} al {diaCorto(hasta)}). Montos sin IVA salvo que se indique; lo de hoy está en el Dashboard.</p>
        </div>
        <ButtonGroup aria-label="Periodo">
          {PERIODOS.map((p) => (
            <Button key={p.dias} color="primary" outline={dias !== p.dias} onClick={() => setDias(p.dias)}>{p.etiqueta}</Button>
          ))}
        </ButtonGroup>
      </div>

      {error && <Alert fade={false} color="danger">{error}</Alert>}
      {cargando || !er ? <Spinner /> : (
        <>
          {/* Cifras principales */}
          <Row className="g-3 mb-4">
            {[
              ['Ventas netas', dinero(er.ingresos.ventas_netas), `${er.ingresos.facturas} facturas · ticket ${dinero(er.ingresos.ticket_promedio)}`],
              ['Utilidad bruta', dinero(er.utilidad_bruta), `Margen bruto ${er.margen_bruto_pct}%`],
              ['Utilidad neta', dinero(er.utilidad_neta), `Margen neto ${er.margen_neto_pct}%`],
              ['IVA por pagar', dinero(er.iva_por_pagar), `Débito ${dinero(er.ingresos.iva_debito)} − crédito ${dinero(er.compras.iva_credito)}`],
            ].map(([etiqueta, valor, nota]) => (
              <Col sm={6} xl={3} key={etiqueta}>
                <div className="erp-stat">
                  <div className="label">{etiqueta}</div>
                  <div className={`value ${etiqueta === 'Utilidad neta' && er.utilidad_neta < 0 ? 'diferencia-neg' : ''}`}>{valor}</div>
                  <div className="small text-mocha">{nota}</div>
                </div>
              </Col>
            ))}
          </Row>

          <Row className="g-4 mb-4">
            {/* Tendencia diaria */}
            <Col xl={8}>
              <Card className="erp-card h-100">
                <CardBody>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <CardTitle tag="h2" className="mb-0">Ventas, costo y utilidad por día</CardTitle>
                    <Button size="sm" color="primary" outline onClick={() => setVerTabla(!verTabla)}>
                      {verTabla ? 'Ver gráfica' : 'Ver tabla'}
                    </Button>
                  </div>
                  {verTabla ? (
                    <div className="tabla-scroll">
                      <Table className="erp-table" size="sm" responsive>
                        <thead><tr><th>Día</th><th className="num">Ventas netas</th><th className="num">Costo</th><th className="num">Gastos</th><th className="num">Utilidad</th></tr></thead>
                        <tbody>
                          {er.serie_diaria.map((d) => (
                            <tr key={d.fecha}>
                              <td>{diaCorto(d.fecha)}</td>
                              <td className="num">{dinero(d.ventas_netas)}</td>
                              <td className="num">{dinero(d.costo_ventas)}</td>
                              <td className="num">{dinero(d.gastos)}</td>
                              <td className={`num ${d.utilidad < 0 ? 'diferencia-neg' : ''}`}>{dinero(d.utilidad)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={er.serie_diaria} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                        <CartesianGrid stroke={TINTA.grid} vertical={false} />
                        <XAxis dataKey="fecha" tickFormatter={diaCorto} tick={{ fill: TINTA.eje, fontSize: 12 }} axisLine={{ stroke: TINTA.grid }} tickLine={false} minTickGap={24} />
                        <YAxis tickFormatter={ejeDinero} tick={{ fill: TINTA.eje, fontSize: 12 }} axisLine={false} tickLine={false} width={56} />
                        <ReferenceLine y={0} stroke="#c3c2b7" />
                        <Tooltip content={<TooltipDinero formatoEtiqueta={diaCorto} />} cursor={{ stroke: TINTA.eje, strokeDasharray: '3 3' }} />
                        <Legend iconType="plainline" wrapperStyle={{ fontSize: 13, color: TINTA.texto }} />
                        <Line type="monotone" dataKey="ventas_netas" name="Ventas netas" stroke={SERIE.ventas} strokeWidth={2} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} />
                        <Line type="monotone" dataKey="costo_ventas" name="Costo de ventas" stroke={SERIE.costo} strokeWidth={2} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} />
                        <Line type="monotone" dataKey="utilidad" name="Utilidad (después de gastos)" stroke={SERIE.utilidad} strokeWidth={2} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                  <p className="small text-mocha mb-0 mt-2">La planilla se reparte en partes iguales entre los días del periodo.</p>
                </CardBody>
              </Card>
            </Col>

            {/* Estado de resultados */}
            <Col xl={4}>
              <Card className="erp-card h-100">
                <CardBody>
                  <CardTitle tag="h2">Estado de resultados</CardTitle>
                  <Table className="erp-table estado-resultados" size="sm" responsive>
                    <tbody>
                      <tr><td>Ventas netas</td><td className="num">{dinero(er.ingresos.ventas_netas)}</td></tr>
                      <tr><td>(−) Costo de ventas</td><td className="num">{dinero(er.costo_ventas)}</td></tr>
                      <tr className="subtotal"><td>Utilidad bruta</td><td className="num">{dinero(er.utilidad_bruta)}</td></tr>
                      <tr><td>(−) Salarios</td><td className="num">{dinero(er.gastos.salarios)}</td></tr>
                      <tr><td>(−) ISSS y AFP patronal</td><td className="num">{dinero(er.gastos.aportes_patronales)}</td></tr>
                      <tr><td>(−) Gastos de caja</td><td className="num">{dinero(er.gastos.gastos_caja)}</td></tr>
                      <tr><td>(−) Mermas de inventario</td><td className="num">{dinero(er.gastos.mermas_inventario)}</td></tr>
                      <tr><td>(−) Faltantes de caja</td><td className="num">{dinero(er.gastos.faltantes_caja)}</td></tr>
                      {er.gastos.sobrantes_caja > 0 && <tr><td>(+) Sobrantes de caja</td><td className="num">{dinero(er.gastos.sobrantes_caja)}</td></tr>}
                      <tr className="total"><td>Utilidad neta</td><td className={`num ${er.utilidad_neta < 0 ? 'diferencia-neg' : ''}`}>{dinero(er.utilidad_neta)}</td></tr>
                    </tbody>
                  </Table>
                  <p className="small text-mocha mb-0">
                    Compras del periodo: {dinero(er.compras.total)}. Propinas cobradas: {dinero(er.propinas)} (pertenecen al personal, no son ingreso).
                  </p>
                </CardBody>
              </Card>
            </Col>
          </Row>
        </>
      )}

      {/* Recomendaciones */}
      {recomendaciones && (
        <Card className="erp-card mb-4">
          <CardBody>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <CardTitle tag="h2" className="mb-0 d-flex align-items-center gap-2"><Lightbulb size={20} /> Cómo mejorar la ganancia</CardTitle>
              {recomendaciones.resumen.impacto_mensual_total > 0 && (
                <span className="impacto-total">Impacto estimado: +{dinero(recomendaciones.resumen.impacto_mensual_total)} al mes</span>
              )}
            </div>
            {recomendaciones.recomendaciones.length === 0 ? (
              <p className="text-mocha mb-0">No hay recomendaciones para este periodo.</p>
            ) : (
              <div className="recomendaciones">
                {recomendaciones.recomendaciones.map((r) => (
                  <article key={`${r.tipo}-${r.titulo}`} className={`recomendacion recomendacion--${r.prioridad}`}>
                    <div className="d-flex justify-content-between gap-2 align-items-start">
                      <h3>{r.titulo}</h3>
                      <Estado mapa={PRIORIDAD} valor={r.prioridad} />
                    </div>
                    <p>{r.detalle}</p>
                    {r.impacto_mensual > 0 && <span className="recomendacion__impacto">+{dinero(r.impacto_mensual)} / mes</span>}
                  </article>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {/* Rentabilidad por producto */}
      <Row className="g-4 mb-4">
        <Col xl={6}>
          <Card className="erp-card h-100">
            <CardBody>
              <CardTitle tag="h2">Utilidad por producto (top 10)</CardTitle>
              {topProductos.length === 0 ? <p className="text-mocha">Sin ventas en el periodo.</p> : (
                <ResponsiveContainer width="100%" height={Math.max(220, topProductos.length * 34)}>
                  <BarChart data={topProductos} layout="vertical" margin={{ top: 0, right: 64, left: 8, bottom: 0 }} barCategoryGap={6}>
                    <CartesianGrid stroke={TINTA.grid} horizontal={false} />
                    <XAxis type="number" tickFormatter={ejeDinero} tick={{ fill: TINTA.eje, fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="nombre" width={150} tick={{ fill: TINTA.texto, fontSize: 12 }} axisLine={{ stroke: '#c3c2b7' }} tickLine={false} />
                    <Tooltip content={<TooltipDinero />} cursor={{ fill: 'rgba(11,11,11,0.04)' }} />
                    <Bar dataKey="utilidad" name="Utilidad" radius={[0, 4, 4, 0]} maxBarSize={22}>
                      {topProductos.map((p) => <Cell key={p.producto_id} fill={p.utilidad < 0 ? SERIE.negativo : SERIE.ventas} />)}
                      <LabelList dataKey="utilidad" position="right" formatter={(v) => dinero(v)} style={{ fill: TINTA.texto, fontSize: 12 }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={6}>
          <Card className="erp-card h-100">
            <CardBody>
              <CardTitle tag="h2">Margen por producto</CardTitle>
              <div className="tabla-scroll">
                <Table className="erp-table" size="sm" hover>
                  <thead><tr><th>Producto</th><th className="num">Unid.</th><th className="num">Utilidad</th><th className="num">Margen periodo</th><th className="num">Margen hoy</th></tr></thead>
                  <tbody>
                    {productos.map((p) => (
                      <tr key={p.producto_id}>
                        <td>{p.nombre} {!p.es_activo && <Badge color="secondary">inactivo</Badge>}</td>
                        <td className="num">{p.unidades}</td>
                        <td className="num">{dinero(p.utilidad)}</td>
                        <td className="num">{p.unidades ? `${p.margen_pct}%` : '—'}</td>
                        <td className={`num ${p.margen_actual_pct < (p.tipo === 'reventa' ? 30 : 60) ? 'diferencia-neg' : ''}`}>{p.margen_actual_pct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
              <p className="small text-mocha mb-0">“Margen hoy” usa el costo actual de la receta; si subió un insumo, baja aquí antes que en el periodo.</p>
            </CardBody>
          </Card>
        </Col>
      </Row>

      {/* Proveedores y cajeros */}
      <Row className="g-4 mb-4">
        <Col xxl={6}>
          <Card className="erp-card h-100">
            <CardBody>
              <CardTitle tag="h2">Costos con proveedores</CardTitle>
              {proveedores && (
                <>
                  <Table className="erp-table" size="sm" responsive>
                    <thead><tr><th>Proveedor</th><th className="num">Compras</th><th className="num">Comprado (sin IVA)</th><th className="num">Saldo</th></tr></thead>
                    <tbody>
                      {proveedores.proveedores.map((p) => (
                        <tr key={p.proveedor_id}>
                          <td>{p.proveedor}</td>
                          <td className="num">{p.compras}</td>
                          <td className="num">{dinero(p.total_sin_iva)}</td>
                          <td className={`num ${p.vencido > 0 ? 'diferencia-neg' : ''}`}>{dinero(p.saldo)}{p.vencido > 0 && ' (vencido)'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                  <h3 className="h6 fw-bold mt-3">Comparación de precios (últimos 90 días)</h3>
                  {proveedores.comparacion_precios.length === 0
                    ? <p className="text-mocha small mb-0">Ningún insumo se ha comprado a más de un proveedor.</p>
                    : proveedores.comparacion_precios.map((c) => (
                      <div key={c.item} className="comparacion">
                        <strong>{c.item}</strong>: más barato con <strong>{c.mejor_proveedor}</strong>.
                        {' '}{c.proveedores.map((p) => `${p.proveedor} $${p.costo_promedio}`).join(' · ')}
                        {c.ahorro_potencial_90d > 0 && <span className="recomendacion__impacto ms-2">ahorro posible {dinero(c.ahorro_potencial_90d)}</span>}
                      </div>
                    ))}
                </>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xxl={6}>
          <Card className="erp-card h-100">
            <CardBody>
              <CardTitle tag="h2">Control de cajeros</CardTitle>
              <Table className="erp-table" size="sm" responsive>
                <thead><tr><th>Cajero</th><th className="num">Turnos</th><th className="num">Con diferencia</th><th className="num">Faltante</th><th className="num">Anulaciones</th><th>Riesgo</th></tr></thead>
                <tbody>
                  {cajeros.map((c) => (
                    <tr key={c.cajero_id}>
                      <td>{c.cajero}</td>
                      <td className="num">{c.turnos}</td>
                      <td className="num">{c.turnos_con_diferencia}</td>
                      <td className={`num ${c.faltante > 0 ? 'diferencia-neg' : ''}`}>{dinero(c.faltante)}</td>
                      <td className="num">{c.anulaciones} ({dinero(c.monto_anulado)})</td>
                      <td><Estado mapa={RIESGO} valor={c.riesgo} /></td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <p className="small text-mocha mb-0">Riesgo alto: faltante mayor a $10, más de 3 anulaciones o 3 turnos con diferencia en el periodo.</p>
            </CardBody>
          </Card>
        </Col>
      </Row>

      {/* Propinas */}
      {propinas && (
        <Card className="erp-card mb-4">
          <CardBody>
            <CardTitle tag="h2">Propinas</CardTitle>
            <Row className="g-3">
              <Col md={4}>
                <div className="erp-stat">
                  <div className="label">Total del periodo</div>
                  <div className="value">{dinero(propinas.total)}</div>
                  <div className="small text-mocha">{propinas.facturas_con_propina} ventas con propina · promedio {dinero(propinas.promedio_por_factura)}</div>
                </div>
              </Col>
              <Col md={8}>
                <Table className="erp-table" size="sm" responsive>
                  <thead><tr><th>Reparto sugerido (partes iguales)</th><th>Cargo</th><th className="num">Monto</th></tr></thead>
                  <tbody>
                    {propinas.reparto_sugerido.map((r) => (
                      <tr key={r.empleado_id}><td>{r.empleado}</td><td className="text-capitalize">{r.cargo}</td><td className="num">{dinero(r.monto)}</td></tr>
                    ))}
                  </tbody>
                </Table>
              </Col>
            </Row>
          </CardBody>
        </Card>
      )}
    </section>
  );
}
