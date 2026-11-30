import React, { useState } from 'react';
import { Alert, Badge, Button, ButtonGroup, Card, CardBody, Spinner, Table } from 'reactstrap';
import { AlertTriangle, Info } from 'lucide-react';
import { dinero, fechaHora } from '../services/api';
import useApi from '../hooks/useApi';

// Nombres legibles de las acciones registradas en la bitácora
const ACCIONES = {
  login: 'Inicio de sesión',
  login_fallido: 'Contraseña incorrecta',
  usuario_bloqueado: 'Usuario bloqueado',
  usuario_creado: 'Usuario creado',
  usuario_modificado: 'Usuario modificado',
  factura_anulada: 'Factura anulada',
  referencia_pago_duplicada: 'Referencia de pago repetida',
  turno_abierto: 'Turno abierto',
  turno_cerrado: 'Turno cerrado (cuadrado)',
  turno_cerrado_con_diferencia: 'Turno cerrado con diferencia',
  caja_ingreso: 'Ingreso de efectivo',
  caja_egreso: 'Retiro de efectivo',
  egreso_rechazado: 'Retiro rechazado (supera el límite)',
  ajuste_inventario: 'Ajuste de inventario',
  precio_modificado: 'Cambio de precio',
  compra_registrada: 'Compra registrada',
  compra_anulada: 'Compra anulada',
  pago_proveedor: 'Pago a proveedor',
  proveedor_creado: 'Proveedor creado',
  proveedor_baja: 'Proveedor dado de baja',
  proveedor_reactivado: 'Proveedor reactivado',
};

// Resume el detalle JSON en una línea legible
const resumir = (detalle) => {
  if (!detalle) return '';
  // En cierres de caja la diferencia viene por método de pago: se muestra el total
  if (detalle.diferencia && typeof detalle.diferencia === 'object') {
    const total = Object.values(detalle.diferencia).reduce((a, b) => a + Number(b), 0);
    return `${detalle.cajero ? `${detalle.cajero} · ` : ''}diferencia: ${dinero(total)}`;
  }
  return Object.entries(detalle)
    .filter(([, v]) => v !== undefined && v !== null && typeof v !== 'object')
    .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${typeof v === 'number' && /monto|total|valor/.test(k) ? dinero(v) : v}`)
    .join(' · ');
};

export default function Auditoria() {
  const [nivel, setNivel] = useState('alerta');
  const { datos: registros, cargando, error } = useApi(`/usuarios/bitacora${nivel ? `?nivel=${nivel}` : ''}`, []);

  return (
    <section>
      <div className="erp-header">
        <div>
          <h1>Bitácora de auditoría</h1>
          <p>Registro inalterable de acciones sensibles: anulaciones, retiros, cierres con diferencia, mermas y accesos.</p>
        </div>
        <ButtonGroup>
          <Button color="primary" outline={nivel !== 'alerta'} onClick={() => setNivel('alerta')}>Solo alertas</Button>
          <Button color="primary" outline={nivel !== ''} onClick={() => setNivel('')}>Todo</Button>
        </ButtonGroup>
      </div>

      <Card className="erp-card">
        <CardBody>
          {error && <Alert fade={false} color="danger">{error}</Alert>}
          {cargando ? <Spinner /> : (
            <Table className="erp-table" hover responsive size="sm">
              <thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th></tr></thead>
              <tbody>
                {registros.length === 0 && <tr><td colSpan={4} className="text-mocha">Sin registros.</td></tr>}
                {registros.map((r) => (
                  <tr key={r.id}>
                    <td className="text-nowrap">{fechaHora(r.fecha)}</td>
                    <td>{r.usuario_nombre || '—'}</td>
                    <td className="text-nowrap">
                      {r.nivel === 'alerta'
                        ? <Badge color="warning" className="d-inline-flex align-items-center gap-1"><AlertTriangle size={12} />{ACCIONES[r.accion] || r.accion}</Badge>
                        : <span className="d-inline-flex align-items-center gap-1"><Info size={12} />{ACCIONES[r.accion] || r.accion}</span>}
                    </td>
                    <td className="small">{resumir(r.detalle)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </section>
  );
}
