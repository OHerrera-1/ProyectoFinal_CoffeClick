import React, { useState } from 'react';
import { ShoppingCart, Plus, Minus, Trash2, Receipt } from 'lucide-react';
import { CATALOGO_PRODUCTOS, CLIENTES_MOCK, IVA_RATE } from '../data/mock';
import '../styles/modules.css';

export default function FacturacionPOS() {
  const [productos, setProductos] = useState(CATALOGO_PRODUCTOS);
  const [carrito, setCarrito] = useState([]);
  const [tipoDoc, setTipoDoc] = useState('FCF');
  const [idCliente, setIdCliente] = useState(1);
  const [metodoPago, setMetodoPago] = useState('Efectivo');
  const [correlativoNum, setCorrelativoNum] = useState(103);
  const [facturas, setFacturas] = useState([]);
  const [mensaje, setMensaje] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('Todos');

  const agregarAlCarrito = (prod) => {
    setCarrito((prev) => {
      const existe = prev.find((item) => item.id_producto === prod.id_producto);
      if (existe) {
        return prev.map((item) =>
          item.id_producto === prod.id_producto
            ? { ...item, cantidad: item.cantidad + 1 }
            : item
        );
      }
      return [...prev, { ...prod, cantidad: 1 }];
    });
  };

  const cambiarCantidad = (id_producto, delta) => {
    setCarrito((prev) =>
      prev
        .map((item) =>
          item.id_producto === id_producto
            ? { ...item, cantidad: item.cantidad + delta }
            : item
        )
        .filter((item) => item.cantidad > 0)
    );
  };

  const totalBruto = carrito.reduce((acc, item) => acc + item.precio_unitario * item.cantidad, 0);
  const subtotal = Number((totalBruto / (1 + IVA_RATE)).toFixed(2));
  const iva = Number((totalBruto - subtotal).toFixed(2));
  const total = Number(totalBruto.toFixed(2));

  const emitirFactura = async (e) => {
    e.preventDefault();
    if (carrito.length === 0) return;

    const correlativo = `${tipoDoc}-${String(correlativoNum).padStart(6, '0')}`;
    const clienteObj = CLIENTES_MOCK.find((c) => c.id_cliente === Number(idCliente));

    const payload = {
      tipo_comprobante: tipoDoc,
      correlativo,
      id_cliente: Number(idCliente),
      metodo_pago: metodoPago,
      subtotal,
      iva,
      total,
      detalles: carrito.map((c) => ({
        id_producto: c.id_producto,
        cantidad: c.cantidad,
        precio_unitario: c.precio_unitario,
      })),
    };

    try {
      await fetch('/api/facturacion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      // Continúa con registro local si el servidor aún no está activo
    }

    setProductos((prev) =>
      prev.map((p) => {
        const enCarrito = carrito.find((c) => c.id_producto === p.id_producto);
        if (!enCarrito) return p;
        return p.tipo === 'Reventa'
          ? { ...p, stock_reventa: Math.max(0, p.stock_reventa - enCarrito.cantidad) }
          : p;
      })
    );

    setFacturas((prev) => [
      {
        correlativo,
        tipoDoc,
        cliente: clienteObj?.nombre || 'Consumidor Final',
        metodoPago,
        subtotal,
        iva,
        total,
      },
      ...prev,
    ]);

    setCorrelativoNum((n) => n + 1);
    setCarrito([]);
    setMensaje(`Documento ${correlativo} emitido (${metodoPago}) por $${total.toFixed(2)}. Recetas descontadas.`);
  };

  const catalogoFiltrado = productos.filter(
    (p) => filtroTipo === 'Todos' || p.tipo === filtroTipo
  );

  return (
    <section>
      <div className="section-header">
        <h3>Punto de Venta y Facturación (POS)</h3>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {['Todos', 'Elaborado', 'Reventa'].map((t) => (
            <button
              key={t}
              type="button"
              className={filtroTipo === t ? 'btn-primary' : 'btn-secondary'}
              onClick={() => setFiltroTipo(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {mensaje && <div className="alert-banner">{mensaje}</div>}

      <div className="module-grid-2">
        <div className="module-card">
          <h4>Menú de Venta ({catalogoFiltrado.length} productos)</h4>
          <div className="pos-products">
            {catalogoFiltrado.map((prod) => (
              <button
                key={prod.id_producto}
                type="button"
                className="pos-item"
                onClick={() => agregarAlCarrito(prod)}
              >
                <span className={`pos-tag ${prod.tipo === 'Reventa' ? 'reventa' : ''}`}>
                  {prod.tipo === 'Reventa' ? `Reventa (${prod.stock_reventa})` : prod.categoria}
                </span>
                <strong>{prod.nombre}</strong>
                <span style={{ color: 'var(--accent-botanical-green)', fontWeight: 700 }}>
                  ${prod.precio_unitario.toFixed(2)}
                </span>
              </button>
            ))}
          </div>
        </div>

        <form className="module-card" onSubmit={emitirFactura}>
          <h4>
            <ShoppingCart size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Orden Actual ({tipoDoc}-{String(correlativoNum).padStart(6, '0')})
          </h4>

          <div className="form-grid">
            <div className="field-box">
              <label>Comprobante</label>
              <select value={tipoDoc} onChange={(e) => setTipoDoc(e.target.value)}>
                <option value="FCF">Factura Consumidor Final</option>
                <option value="CCF">Crédito Fiscal (CCF)</option>
              </select>
            </div>

            <div className="field-box">
              <label>Método de Pago</label>
              <select value={metodoPago} onChange={(e) => setMetodoPago(e.target.value)}>
                <option value="Efectivo">Efectivo</option>
                <option value="Tarjeta">Tarjeta POS</option>
                <option value="Bitcoin / Chivo Wallet">Bitcoin / Chivo Wallet</option>
              </select>
            </div>
          </div>

          <div className="field-box" style={{ marginBottom: '0.8rem' }}>
            <label>Cliente</label>
            <select value={idCliente} onChange={(e) => setIdCliente(e.target.value)}>
              {CLIENTES_MOCK.map((c) => (
                <option key={c.id_cliente} value={c.id_cliente}>
                  {c.nombre} {c.nrc ? `(NRC: ${c.nrc})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="cart-list">
            {carrito.length === 0 ? (
              <p style={{ color: 'var(--coffee-mocha)', fontSize: '0.88rem' }}>
                Selecciona productos del catálogo para armar la orden.
              </p>
            ) : (
              carrito.map((item) => (
                <div key={item.id_producto} className="cart-row">
                  <div>
                    <strong>{item.nombre}</strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--coffee-mocha)' }}>
                      ${item.precio_unitario.toFixed(2)} c/u
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <button type="button" className="btn-step" onClick={() => cambiarCantidad(item.id_producto, -1)}>
                      <Minus size={14} />
                    </button>
                    <span>{item.cantidad}</span>
                    <button type="button" className="btn-step" onClick={() => cambiarCantidad(item.id_producto, 1)}>
                      <Plus size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn-step"
                      onClick={() => cambiarCantidad(item.id_producto, -item.cantidad)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="totals-box">
            <div className="totals-row">
              <span>Subtotal Neto:</span>
              <span>${subtotal.toFixed(2)}</span>
            </div>
            <div className="totals-row">
              <span>IVA (13%):</span>
              <span>${iva.toFixed(2)}</span>
            </div>
            <div className="totals-row grand">
              <span>Total a Pagar:</span>
              <span>${total.toFixed(2)}</span>
            </div>
          </div>

          <button type="submit" className="btn-primary" style={{ width: '100%' }}>
            <Receipt size={18} />
            Emitir {tipoDoc}
          </button>
        </form>
      </div>

      {facturas.length > 0 && (
        <div className="table-card" style={{ marginTop: '1.5rem' }}>
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Correlativo</th>
                <th>Tipo</th>
                <th>Cliente</th>
                <th>Pago</th>
                <th>IVA 13%</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {facturas.map((f) => (
                <tr key={f.correlativo}>
                  <td><strong>{f.correlativo}</strong></td>
                  <td>{f.tipoDoc}</td>
                  <td>{f.cliente}</td>
                  <td>{f.metodoPago}</td>
                  <td>${f.iva.toFixed(2)}</td>
                  <td><strong>${f.total.toFixed(2)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}