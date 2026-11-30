import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert, Badge, Button, ButtonGroup, FormFeedback, Input, Label, Modal, ModalBody, ModalFooter, ModalHeader, Spinner, Table,
} from 'reactstrap';
import { CreditCard } from 'lucide-react';
import { api, dinero, etiquetaMetodo, fechaHora, METODOS_PAGO } from '../services/api';
import { calcularTotales, aCentavos } from '../utils/iva';
import { formatearTarjeta, marcaTarjeta, validarDatosTarjeta } from '../utils/validaciones';
import { useCaja } from '../context/CajaContext';
import '../styles/ventas.css';

// Propina sugerida: se calcula sobre el consumo SIN IVA (la propina no es venta gravada)
const OPCIONES_PROPINA = [0, 5, 10, 15];
const PAGO_VACIO = { metodo: 'efectivo', monto: '', referencia: '', numero: '', vencimiento: '', titular_dui: '' };

export default function Ventas() {
  const { turno } = useCaja();

  const [productos, setProductos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [carrito, setCarrito] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [categoria, setCategoria] = useState('Todas');

  const [tipo, setTipo] = useState('FCF');
  const [clienteId, setClienteId] = useState('');
  const [nombreCliente, setNombreCliente] = useState('');
  const [propinaPct, setPropinaPct] = useState(0);
  const [propinaOtra, setPropinaOtra] = useState('');
  const [pagos, setPagos] = useState([{ ...PAGO_VACIO }]);
  const [recibido, setRecibido] = useState('');
  const [intentoCobro, setIntentoCobro] = useState(false);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [errorProductos, setErrorProductos] = useState('');
  const [facturaRegistrada, setFacturaRegistrada] = useState(null);

  const peticionProductos = useRef(null);
  const bloqueo = useRef(false); // evita registrar la misma venta dos veces

  async function cargarProductos() {
    peticionProductos.current?.abort();
    const controlador = new AbortController();
    peticionProductos.current = controlador;

    setCargando(true);
    setErrorProductos('');
    try {
      const datos = await api.get('/inventario/productos', { signal: controlador.signal });
      if (!Array.isArray(datos)) throw new Error('El catálogo recibido tiene un formato inesperado.');
      setProductos(datos.map((p) => ({ ...p, precio: Number(p.precio_venta) })));
    } catch (err) {
      if (err.name !== 'AbortError') setErrorProductos(err.message);
    } finally {
      if (!controlador.signal.aborted) setCargando(false);
    }
  }

  useEffect(() => {
    cargarProductos();
    // Clientes contribuyentes para emitir CCF
    api.get('/clientes?tipo=juridico').then(setClientes).catch(() => setClientes([]));
    return () => peticionProductos.current?.abort();
  }, []);

  // ---------- Carrito ----------
  function agregarProducto(producto) {
    if (bloqueo.current) return;
    const cantidadActual = carrito.find((item) => item.id === producto.id)?.cantidad || 0;

    if (producto.tipo === 'reventa' && producto.stock_actual != null && cantidadActual + 1 > Number(producto.stock_actual)) {
      setError(`Stock insuficiente de ${producto.nombre}.`);
      return;
    }
    setError('');
    setCarrito((actual) => (actual.some((item) => item.id === producto.id)
      ? actual.map((item) => (item.id === producto.id ? { ...item, cantidad: item.cantidad + 1 } : item))
      : [...actual, { ...producto, cantidad: 1 }]));
  }

  function restarProducto(id) {
    if (bloqueo.current) return;
    setCarrito((actual) => actual
      .map((item) => (item.id === id ? { ...item, cantidad: item.cantidad - 1 } : item))
      .filter((item) => item.cantidad > 0));
  }

  function quitarProducto(id) {
    if (bloqueo.current) return;
    setCarrito((actual) => actual.filter((item) => item.id !== id));
  }

  function reiniciarCobro() {
    setPagos([{ ...PAGO_VACIO }]);
    setRecibido('');
    setPropinaPct(0);
    setPropinaOtra('');
    setIntentoCobro(false);
  }

  function vaciarOrden() {
    if (bloqueo.current) return;
    setCarrito([]);
    reiniciarCobro();
  }

  // ---------- Totales, propina y pagos ----------
  const totales = calcularTotales(carrito, tipo);
  const propinaC = propinaPct === 'otra'
    ? Math.max(0, aCentavos(propinaOtra || 0))
    : Math.round((aCentavos(totales.subtotal) * propinaPct) / 100);
  const totalCobrarC = totales.totalC + propinaC;
  const pagadoC = pagos.reduce((acc, p) => acc + aCentavos(p.monto || 0), 0);
  const restanteC = totalCobrarC - pagadoC;
  const efectivoC = pagos.filter((p) => p.metodo === 'efectivo').reduce((acc, p) => acc + aCentavos(p.monto || 0), 0);
  const vuelto = recibido !== '' ? (aCentavos(recibido) - efectivoC) / 100 : null;

  // Errores de cada pago (tarjeta: número, vencimiento, DUI y autorización; billeteras: ID de transacción)
  const erroresPago = pagos.map((p) => {
    if (p.metodo === 'tarjeta') return validarDatosTarjeta(p);
    if (p.metodo !== 'efectivo' && !/^[A-Za-z0-9-]{6,40}$/.test(p.referencia.trim())) return { referencia: 'Mínimo 6 caracteres' };
    return {};
  });
  const pagosValidos = erroresPago.every((e) => Object.keys(e).length === 0);

  const actualizarPago = (indice, campo, valor) => setPagos((a) => a.map((p, i) => (i === indice ? { ...p, [campo]: valor } : p)));

  // Completa el monto restante en una línea de pago (o crea una con ese método)
  const completarCon = (metodo) => {
    setPagos((actual) => {
      const conMonto = actual.filter((p) => Number(p.monto) > 0);
      const faltaC = totalCobrarC - conMonto.reduce((acc, p) => acc + aCentavos(p.monto), 0);
      if (faltaC <= 0) return actual;
      const existente = conMonto.findIndex((p) => p.metodo === metodo);
      if (existente >= 0) {
        return conMonto.map((p, i) => (i === existente ? { ...p, monto: ((aCentavos(p.monto) + faltaC) / 100).toFixed(2) } : p));
      }
      return [...conMonto, { ...PAGO_VACIO, metodo, monto: (faltaC / 100).toFixed(2) }];
    });
  };

  const puedeCobrar = turno && carrito.length > 0 && restanteC === 0 && !guardando && !cargando
    && (tipo === 'FCF' || clienteId);

  async function registrarVenta() {
    if (bloqueo.current || !puedeCobrar) return;
    setIntentoCobro(true);
    setError('');
    if (!pagosValidos) {
      setError('Revisá los datos de pago marcados en rojo.');
      return;
    }
    if (vuelto !== null && vuelto < 0) {
      setError('El efectivo recibido es menor al monto en efectivo.');
      return;
    }

    bloqueo.current = true;
    setGuardando(true);
    try {
      const datos = await api.post('/facturacion', {
        tipo,
        cliente_id: tipo === 'CCF' ? Number(clienteId) : undefined,
        nombre_cliente: tipo === 'FCF' ? (nombreCliente.trim() || 'Consumidor Final') : undefined,
        propina: propinaC / 100,
        items: carrito.map((item) => ({ producto_id: item.id, cantidad: item.cantidad })),
        // El número completo de la tarjeta viaja solo para validarse; el backend guarda los últimos 4
        pagos: pagos
          .filter((p) => Number(p.monto) > 0)
          .map((p) => ({
            metodo: p.metodo,
            monto: Number(p.monto),
            referencia: p.metodo === 'efectivo' ? undefined : p.referencia.trim(),
            tarjeta: p.metodo === 'tarjeta'
              ? { numero: p.numero, vencimiento: p.vencimiento, titular_dui: p.titular_dui }
              : undefined,
          })),
      });

      setFacturaRegistrada({ ...datos, vuelto });
      setCarrito([]);
      setNombreCliente('');
      reiniciarCobro();
      await cargarProductos();
    } catch (err) {
      setError(err.status === 0
        ? 'Se perdió la conexión. Antes de reintentar, revisá el historial de facturas para confirmar si la venta se registró.'
        : err.message);
    } finally {
      bloqueo.current = false;
      setGuardando(false);
    }
  }

  // ---------- Catálogo ----------
  const categorias = ['Todas', ...new Set(productos.map((p) => p.categoria).filter(Boolean))];
  const productosFiltrados = productos.filter((p) => (categoria === 'Todas' || p.categoria === categoria)
    && p.nombre.toLowerCase().includes(busqueda.trim().toLowerCase()));

  const errorVisible = (indice, campo) => (intentoCobro || pagos[indice][campo]) && erroresPago[indice][campo];

  return (
    <section className="ventas">
      <header className="ventas__encabezado">
        <h1>Punto de venta</h1>
        <p>Seleccioná los productos, elegí el comprobante y cobrá con uno o varios métodos de pago.</p>
      </header>

      {!turno && (
        <Alert fade={false} color="warning" className="mb-0">
          Para cobrar necesitás un turno de caja abierto. <Link to="/caja">Abrir turno en Caja</Link>
        </Alert>
      )}
      {error && <Alert fade={false} color="danger" className="mb-0" toggle={() => setError('')}>{error}</Alert>}

      <div className="ventas__contenido">
        {/* Catálogo */}
        <section className="ventas__panel">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="mb-0">Productos</h2>
            <Button size="sm" color="primary" outline onClick={cargarProductos} disabled={cargando || guardando}>
              {cargando ? 'Cargando...' : 'Actualizar'}
            </Button>
          </div>

          <input type="search" aria-label="Buscar producto" placeholder="Buscar producto..."
            value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />

          <div className="d-flex flex-wrap gap-2 mb-3">
            {categorias.map((cat) => (
              <Button key={cat} size="sm" color="primary" outline={categoria !== cat} onClick={() => setCategoria(cat)}>{cat}</Button>
            ))}
          </div>

          {errorProductos && <Alert fade={false} color="danger">{errorProductos}</Alert>}

          {cargando ? <Spinner /> : (
            <div className="ventas__productos">
              {!errorProductos && productosFiltrados.length === 0 && <p>No hay productos para mostrar.</p>}
              {productosFiltrados.map((producto) => {
                const agotado = producto.tipo === 'reventa' && producto.stock_actual != null && Number(producto.stock_actual) < 1;
                return (
                  <article className="ventas__producto" key={producto.id}>
                    <span>
                      {producto.categoria}
                      {producto.tipo === 'reventa' && <Badge color="secondary" pill className="ms-2">Stock {Number(producto.stock_actual)}</Badge>}
                    </span>
                    <h3>{producto.nombre}</h3>
                    {producto.descripcion && <p>{producto.descripcion}</p>}
                    <strong>{dinero(producto.precio)}</strong>
                    <Button color="primary" disabled={guardando || agotado} onClick={() => agregarProducto(producto)}>
                      {agotado ? 'Agotado' : 'Agregar'}
                    </Button>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Orden y cobro */}
        <section className="ventas__panel">
          <h2>Orden actual</h2>

          <div className="ventas__datos">
            <Label className="form-label mb-0">Comprobante</Label>
            <ButtonGroup>
              <Button color="primary" outline={tipo !== 'FCF'} onClick={() => setTipo('FCF')}>Consumidor final</Button>
              <Button color="primary" outline={tipo !== 'CCF'} onClick={() => setTipo('CCF')}>Crédito fiscal</Button>
            </ButtonGroup>

            {tipo === 'FCF' ? (
              <>
                <label htmlFor="nombreCliente">Nombre del cliente (opcional)</label>
                <input id="nombreCliente" type="text" placeholder="Consumidor Final" value={nombreCliente}
                  disabled={guardando} onChange={(e) => setNombreCliente(e.target.value)} />
              </>
            ) : (
              <>
                <label htmlFor="clienteCcf">Cliente contribuyente</label>
                <select id="clienteCcf" value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
                  <option value="">Seleccionar...</option>
                  {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre} · NRC {c.nrc}</option>)}
                </select>
                <Link to="/clientes" className="small">Registrar cliente nuevo</Link>
              </>
            )}
          </div>

          {carrito.length === 0 ? (
            <p className="ventas__vacio">Todavía no agregaste productos.</p>
          ) : (
            <>
              <Table className="erp-table mb-3" size="sm">
                <tbody>
                  {carrito.map((item) => (
                    <tr key={item.id}>
                      <td>{item.nombre}</td>
                      <td className="text-nowrap">
                        <Button size="sm" color="secondary" outline disabled={guardando} onClick={() => restarProducto(item.id)} aria-label={`Restar ${item.nombre}`}>−</Button>
                        <span className="mx-2">{item.cantidad}</span>
                        <Button size="sm" color="secondary" outline disabled={guardando} onClick={() => agregarProducto(item)} aria-label={`Sumar ${item.nombre}`}>+</Button>
                      </td>
                      <td className="num">{dinero(item.precio * item.cantidad)}</td>
                      <td className="text-end">
                        <Button size="sm" close disabled={guardando} onClick={() => quitarProducto(item.id)} aria-label={`Quitar ${item.nombre}`} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>

              <div className="mb-2">
                <div className="d-flex justify-content-between"><span>Subtotal (sin IVA)</span><span>{dinero(totales.subtotal)}</span></div>
                <div className="d-flex justify-content-between"><span>IVA 13%</span><span>{dinero(totales.iva)}</span></div>
                <div className="d-flex justify-content-between fw-bold"><span>Total factura</span><span>{dinero(totales.total)}</span></div>
              </div>

              <div className="mb-3">
                <Label className="form-label mb-1">Propina (sobre el consumo sin IVA)</Label>
                <div className="d-flex flex-wrap gap-1 align-items-center">
                  {OPCIONES_PROPINA.map((p) => (
                    <Button key={p} size="sm" color="primary" outline={propinaPct !== p} onClick={() => setPropinaPct(p)}>
                      {p === 0 ? 'Sin propina' : `${p}%`}
                    </Button>
                  ))}
                  <Button size="sm" color="primary" outline={propinaPct !== 'otra'} onClick={() => setPropinaPct('otra')}>Otra</Button>
                  {propinaPct === 'otra' && (
                    <Input bsSize="sm" type="number" min="0" step="0.01" placeholder="$" style={{ width: 90 }} aria-label="Monto de propina"
                      value={propinaOtra} onChange={(e) => setPropinaOtra(e.target.value)} />
                  )}
                </div>
                <div className="d-flex justify-content-between fs-5 fw-bold mt-2">
                  <span>A cobrar</span><span>{dinero(totalCobrarC / 100)}</span>
                </div>
                {propinaC > 0 && <div className="small text-mocha text-end">incluye propina de {dinero(propinaC / 100)}</div>}
              </div>

              <h3 className="h6 fw-bold">Pago</h3>
              {pagos.map((pago, indice) => (
                 
                <div className="pago-linea" key={indice}>
                  <div className="d-flex gap-2">
                    <Input type="select" bsSize="sm" aria-label="Método de pago" value={pago.metodo} onChange={(e) => actualizarPago(indice, 'metodo', e.target.value)}>
                      {METODOS_PAGO.map((m) => <option key={m.valor} value={m.valor}>{m.etiqueta}</option>)}
                    </Input>
                    <Input type="number" bsSize="sm" min="0" step="0.01" placeholder="0.00" aria-label="Monto" value={pago.monto}
                      onChange={(e) => actualizarPago(indice, 'monto', e.target.value)} />
                    {pagos.length > 1 && (
                      <Button size="sm" close onClick={() => setPagos((a) => a.filter((_, i) => i !== indice))} aria-label="Quitar pago" />
                    )}
                  </div>

                  {pago.metodo === 'tarjeta' && (
                    <div className="pago-tarjeta">
                      <div className="pago-tarjeta__titulo">
                        <CreditCard size={16} /> {marcaTarjeta(pago.numero) || 'Tarjeta'}
                      </div>
                      <Input bsSize="sm" inputMode="numeric" autoComplete="off" placeholder="Número de tarjeta" aria-label="Número de tarjeta"
                        value={pago.numero} invalid={Boolean(errorVisible(indice, 'numero'))}
                        onChange={(e) => actualizarPago(indice, 'numero', formatearTarjeta(e.target.value))} />
                      <FormFeedback>{erroresPago[indice].numero}</FormFeedback>
                      <div className="d-flex gap-2">
                        <div className="flex-fill">
                          <Input bsSize="sm" placeholder="MM/AA" aria-label="Vencimiento" maxLength={5} value={pago.vencimiento}
                            invalid={Boolean(errorVisible(indice, 'vencimiento'))}
                            onChange={(e) => actualizarPago(indice, 'vencimiento', e.target.value.replace(/[^\d/]/g, '').replace(/^(\d{2})(\d)/, '$1/$2'))} />
                          <FormFeedback>{erroresPago[indice].vencimiento}</FormFeedback>
                        </div>
                        <div className="flex-fill">
                          <Input bsSize="sm" placeholder="DUI del titular" aria-label="DUI del titular" maxLength={10} value={pago.titular_dui}
                            invalid={Boolean(errorVisible(indice, 'titular_dui'))}
                            onChange={(e) => actualizarPago(indice, 'titular_dui', e.target.value.replace(/[^\d-]/g, '').replace(/^(\d{8})(\d)$/, '$1-$2'))} />
                          <FormFeedback>{erroresPago[indice].titular_dui}</FormFeedback>
                        </div>
                      </div>
                    </div>
                  )}

                  {pago.metodo !== 'efectivo' && (
                    <div className="mt-1">
                      <Input bsSize="sm" aria-label="Referencia del pago"
                        placeholder={pago.metodo === 'tarjeta' ? 'Código de autorización del POS' : 'ID de transacción'}
                        value={pago.referencia} invalid={Boolean(errorVisible(indice, 'referencia'))}
                        onChange={(e) => actualizarPago(indice, 'referencia', e.target.value.toUpperCase())} />
                      <FormFeedback>{erroresPago[indice].referencia}</FormFeedback>
                    </div>
                  )}
                </div>
              ))}

              <div className="d-flex flex-wrap gap-1 mb-2">
                {METODOS_PAGO.map((m) => (
                  <Button key={m.valor} size="sm" color="primary" outline disabled={restanteC <= 0} onClick={() => completarCon(m.valor)}>
                    Completar con {m.etiqueta}
                  </Button>
                ))}
              </div>

              <p className={`mb-2 ${restanteC === 0 ? 'text-success' : 'diferencia-neg'}`}>
                {restanteC === 0 ? 'Pago completo' : restanteC > 0 ? `Falta cobrar ${dinero(restanteC / 100)}` : `Los pagos exceden el total por ${dinero(-restanteC / 100)}`}
              </p>

              {efectivoC > 0 && (
                <div className="d-flex align-items-center gap-2 mb-3">
                  <Label for="recibido" className="form-label mb-0 text-nowrap">Efectivo recibido</Label>
                  <Input id="recibido" bsSize="sm" type="number" min="0" step="0.01" value={recibido} onChange={(e) => setRecibido(e.target.value)} />
                  {vuelto !== null && <span className="text-nowrap fw-bold">Vuelto: {dinero(Math.max(vuelto, 0))}</span>}
                </div>
              )}

              <div className="d-flex gap-2">
                <Button color="secondary" outline disabled={guardando} onClick={vaciarOrden}>Vaciar</Button>
                <Button color="success" className="flex-grow-1" disabled={!puedeCobrar} onClick={registrarVenta}>
                  {guardando ? <Spinner size="sm" /> : `Cobrar ${dinero(totalCobrarC / 100)}`}
                </Button>
              </div>
              {tipo === 'CCF' && !clienteId && <p className="small text-mocha mt-2 mb-0">Seleccioná el cliente para emitir el CCF.</p>}
            </>
          )}
        </section>
      </div>

      {/* Comprobante con estilo de ticket */}
      <Modal isOpen={Boolean(facturaRegistrada)} toggle={() => setFacturaRegistrada(null)} centered contentClassName="ticket-modal">
        <ModalHeader toggle={() => setFacturaRegistrada(null)}>
          {facturaRegistrada?.tipo === 'CCF' ? 'Comprobante de Crédito Fiscal' : 'Factura de Consumidor Final'}
        </ModalHeader>
        {facturaRegistrada && (
          <ModalBody>
            <div className="ticket">
              <div className="ticket__encabezado">
                <strong>CoffeClick</strong>
                <span>Café de especialidad</span>
                <span>{facturaRegistrada.numero_correlativo}</span>
                <span>{fechaHora(facturaRegistrada.fecha_emision)}</span>
              </div>
              <div className="ticket__linea">Cliente: {facturaRegistrada.nombre_cliente}</div>
              {facturaRegistrada.cliente?.nrc && (
                <div className="ticket__linea">NIT {facturaRegistrada.cliente.nit} · NRC {facturaRegistrada.cliente.nrc}</div>
              )}
              <div className="ticket__linea">Cajero: {turno?.cajero_nombre}</div>
              <div className="ticket__separador" />
              {facturaRegistrada.detalles.map((d) => (
                <div className="ticket__fila" key={d.id}>
                  <span>{d.cantidad} × {d.nombre_producto}</span>
                  <span>{dinero(d.subtotal_linea)}</span>
                </div>
              ))}
              <div className="ticket__separador" />
              <div className="ticket__fila"><span>Subtotal</span><span>{dinero(facturaRegistrada.subtotal)}</span></div>
              <div className="ticket__fila"><span>IVA 13%</span><span>{dinero(facturaRegistrada.iva_monto)}</span></div>
              <div className="ticket__fila ticket__total"><span>TOTAL</span><span>{dinero(facturaRegistrada.total)}</span></div>
              {Number(facturaRegistrada.propina) > 0 && (
                <div className="ticket__fila"><span>Propina</span><span>{dinero(facturaRegistrada.propina)}</span></div>
              )}
              <div className="ticket__separador" />
              {(facturaRegistrada.pagos || []).map((p) => (
                <div className="ticket__fila" key={p.id}>
                  <span>
                    {etiquetaMetodo(p.metodo)}
                    {p.tarjeta_ultimos4 && ` ${p.tarjeta_marca} •••• ${p.tarjeta_ultimos4}`}
                  </span>
                  <span>{dinero(p.monto)}</span>
                </div>
              ))}
              {facturaRegistrada.vuelto > 0 && (
                <div className="ticket__fila"><span>Vuelto</span><span>{dinero(facturaRegistrada.vuelto)}</span></div>
              )}
              <div className="ticket__pie">¡Gracias por su visita!</div>
            </div>
          </ModalBody>
        )}
        <ModalFooter>
          <Button color="secondary" outline onClick={() => window.print()}>Imprimir</Button>
          <Button color="primary" onClick={() => setFacturaRegistrada(null)}>Nueva venta</Button>
        </ModalFooter>
      </Modal>
    </section>
  );
}
