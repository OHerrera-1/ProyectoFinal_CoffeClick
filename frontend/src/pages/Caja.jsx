import React, { useState } from 'react';
import { Wallet, LockOpen, Lock } from 'lucide-react';
import '../styles/modules.css';

export default function Caja() {
  const [turnoAbierto, setTurnoAbierto] = useState(true);
  const [montoInicial, setMontoInicial] = useState(100.00);
  const [movimientos, setMovimientos] = useState([
    { id: 1, concepto: 'Venta FCF-000101', metodo: 'Efectivo', monto: 7.50 },
    { id: 2, concepto: 'Venta CCF-000102', metodo: 'Tarjeta', monto: 18.40 },
    { id: 3, concepto: 'Venta FCF-000103', metodo: 'Bitcoin / Chivo Wallet', monto: 12.25 },
  ]);
  const [concepto, setConcepto] = useState('');
  const [metodo, setMetodo] = useState('Efectivo');
  const [monto, setMonto] = useState('');
  const [mensaje, setMensaje] = useState('');

  const registrarMovimiento = async (e) => {
    e.preventDefault();
    if (!concepto.trim() || !monto) return;

    const nuevo = {
      id: movimientos.length + 1,
      concepto: concepto.trim(),
      metodo,
      monto: Number(monto),
    };

    try {
      await fetch('/api/caja', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nuevo),
      });
    } catch {
      // Registro local de respaldo
    }

    setMovimientos((prev) => [nuevo, ...prev]);
    setConcepto('');
    setMonto('');
  };

  const totalEfectivo = movimientos
    .filter((m) => m.metodo === 'Efectivo')
    .reduce((acc, m) => acc + m.monto, Number(montoInicial));

  const totalTarjeta = movimientos
    .filter((m) => m.metodo === 'Tarjeta')
    .reduce((acc, m) => acc + m.monto, 0);

  const totalDigital = movimientos
    .filter((m) => m.metodo === 'Bitcoin / Chivo Wallet')
    .reduce((acc, m) => acc + m.monto, 0);

  const alternarTurno = () => {
    const nuevoEstado = !turnoAbierto;
    setTurnoAbierto(nuevoEstado);
    setMensaje(
      nuevoEstado
        ? `Turno abierto con fondo inicial de $${Number(montoInicial).toFixed(2)}.`
        : `Arqueo cerrado. Total cuadre de caja: $${(totalEfectivo + totalTarjeta + totalDigital).toFixed(2)}.`
    );
  };

  return (
    <section>
      <div className="section-header">
        <h3>Control de Caja y Flujos por Turno</h3>
        <button type="button" className={turnoAbierto ? 'btn-secondary' : 'btn-primary'} onClick={alternarTurno}>
          {turnoAbierto ? <Lock size={16} /> : <LockOpen size={16} />}
          {turnoAbierto ? 'Cerrar Turno y Arquear' : 'Abrir Nuevo Turno'}
        </button>
      </div>

      {mensaje && <div className="alert-banner">{mensaje}</div>}

      <div className="kpi-grid">
        <article className="kpi-card">
          <div>
            <div className="kpi-label">Efectivo (inc. base)</div>
            <div className="kpi-value">${totalEfectivo.toFixed(2)}</div>
            <div className="kpi-trend">Fondo base: ${Number(montoInicial).toFixed(2)}</div>
          </div>
          <div className="kpi-icon"><Wallet size={22} /></div>
        </article>

        <article className="kpi-card">
          <div>
            <div className="kpi-label">Tarjetas POS</div>
            <div className="kpi-value">${totalTarjeta.toFixed(2)}</div>
            <div className="kpi-trend">Lote bancario del turno</div>
          </div>
          <div className="kpi-icon"><Wallet size={22} /></div>
        </article>

        <article className="kpi-card">
          <div>
            <div className="kpi-label">Bitcoin / Chivo Wallet</div>
            <div className="kpi-value">${totalDigital.toFixed(2)}</div>
            <div className="kpi-trend">Pagos digitales QR</div>
          </div>
          <div className="kpi-icon"><Wallet size={22} /></div>
        </article>
      </div>

      {turnoAbierto && (
        <form className="module-card" style={{ marginBottom: '1.5rem' }} onSubmit={registrarMovimiento}>
          <h4>Registrar Movimiento de Caja</h4>
          <div className="form-grid">
            <div className="field-box">
              <label>Fondo Inicial ($)</label>
              <input
                type="number"
                step="0.01"
                value={montoInicial}
                onChange={(e) => setMontoInicial(e.target.value)}
              />
            </div>
            <div className="field-box">
              <label>Concepto</label>
              <input
                type="text"
                placeholder="Ej. Venta mostrador o pago menor"
                value={concepto}
                onChange={(e) => setConcepto(e.target.value)}
              />
            </div>
            <div className="field-box">
              <label>Método</label>
              <select value={metodo} onChange={(e) => setMetodo(e.target.value)}>
                <option value="Efectivo">Efectivo</option>
                <option value="Tarjeta">Tarjeta</option>
                <option value="Bitcoin / Chivo Wallet">Bitcoin / Chivo Wallet</option>
              </select>
            </div>
            <div className="field-box">
              <label>Monto ($)</label>
              <input
                type="number"
                step="0.01"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
              />
            </div>
          </div>
          <button type="submit" className="btn-primary">Agregar Movimiento</button>
        </form>
      )}

      <div className="table-card">
        <table className="inventory-table">
          <thead>
            <tr>
              <th>Concepto</th>
              <th>Método de Pago</th>
              <th>Monto</th>
            </tr>
          </thead>
          <tbody>
            {movimientos.map((m) => (
              <tr key={m.id}>
                <td><strong>{m.concepto}</strong></td>
                <td>{m.metodo}</td>
                <td>${m.monto.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}