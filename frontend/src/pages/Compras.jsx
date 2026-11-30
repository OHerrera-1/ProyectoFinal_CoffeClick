import React, { useState } from 'react';
import { Truck, PlusCircle } from 'lucide-react';
import { PROVEEDORES_MOCK, INSUMOS_INICIALES, COMPRAS_INICIALES } from '../data/mock';
import '../styles/modules.css';

export default function Compras() {
  const [compras, setCompras] = useState(COMPRAS_INICIALES);
  const [numeroFactura, setNumeroFactura] = useState('');
  const [proveedor, setProveedor] = useState(PROVEEDORES_MOCK[0].nombre);
  const [insumo, setInsumo] = useState(INSUMOS_INICIALES[0].nombre);
  const [cantidad, setCantidad] = useState(1000);
  const [total, setTotal] = useState(45.00);
  const [condicion, setCondicion] = useState('Pendiente (CxP)');
  const [aviso, setAviso] = useState('');

  const registrarCompra = async (e) => {
    e.preventDefault();
    if (!numeroFactura.trim()) return;

    const nueva = {
      id_compra: compras.length + 1,
      numero_factura: numeroFactura.trim(),
      proveedor,
      insumo,
      cantidad: Number(cantidad),
      total: Number(total),
      estado_pago: condicion,
    };

    try {
      await fetch('/api/compras', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nueva),
      });
    } catch {
      // Mantiene actualización en interfaz local
    }

    setCompras((prev) => [nueva, ...prev]);
    setNumeroFactura('');
    setAviso(`Compra ${nueva.numero_factura} registrada. Inventario actualizado y ${condicion}.`);
  };

  const totalPorPagar = compras
    .filter((c) => c.estado_pago.includes('Pendiente'))
    .reduce((acc, c) => acc + c.total, 0);

  return (
    <section>
      <div className="section-header">
        <h3>Compras, Proveedores y Cuentas por Pagar</h3>
        <span className="role-pill">Cuentas por Pagar: ${totalPorPagar.toFixed(2)}</span>
      </div>

      {aviso && <div className="alert-banner">{aviso}</div>}

      <form className="module-card" style={{ marginBottom: '1.5rem' }} onSubmit={registrarCompra}>
        <h4>
          <Truck size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Registrar Factura de Compra de Insumos
        </h4>

        <div className="form-grid">
          <div className="field-box">
            <label>N° Comprobante / CCF</label>
            <input
              type="text"
              placeholder="Ej. CCF-9021"
              value={numeroFactura}
              onChange={(e) => setNumeroFactura(e.target.value)}
              required
            />
          </div>

          <div className="field-box">
            <label>Proveedor</label>
            <select value={proveedor} onChange={(e) => setProveedor(e.target.value)}>
              {PROVEEDORES_MOCK.map((p) => (
                <option key={p.id_proveedor} value={p.nombre}>{p.nombre}</option>
              ))}
            </select>
          </div>

          <div className="field-box">
            <label>Insumo recibido</label>
            <select value={insumo} onChange={(e) => setInsumo(e.target.value)}>
              {INSUMOS_INICIALES.map((i) => (
                <option key={i.id_insumo} value={i.nombre}>{i.nombre}</option>
              ))}
            </select>
          </div>

          <div className="field-box">
            <label>Cantidad ingresada</label>
            <input type="number" min="1" value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
          </div>

          <div className="field-box">
            <label>Monto Total ($)</label>
            <input type="number" step="0.01" min="0.1" value={total} onChange={(e) => setTotal(e.target.value)} />
          </div>

          <div className="field-box">
            <label>Condición de Pago</label>
            <select value={condicion} onChange={(e) => setCondicion(e.target.value)}>
              <option value="Pendiente (CxP)">Crédito (Cuenta por Pagar)</option>
              <option value="Pagada">Contado (Pagada)</option>
            </select>
          </div>
        </div>

        <button type="submit" className="btn-primary">
          <PlusCircle size={18} />
          Ingresar Compra al Inventario
        </button>
      </form>

      <div className="table-card">
        <table className="inventory-table">
          <thead>
            <tr>
              <th>Comprobante</th>
              <th>Proveedor</th>
              <th>Insumo</th>
              <th>Cantidad</th>
              <th>Total</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {compras.map((c) => (
              <tr key={c.id_compra}>
                <td><strong>{c.numero_factura}</strong></td>
                <td>{c.proveedor}</td>
                <td>{c.insumo}</td>
                <td>{c.cantidad}</td>
                <td>${c.total.toFixed(2)}</td>
                <td>
                  <span className={`status-pill ${c.estado_pago.includes('Pendiente') ? 'status-low' : 'status-ok'}`}>
                    {c.estado_pago}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}