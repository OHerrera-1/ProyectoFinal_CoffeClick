import React, { useState } from 'react';
import { Users, UserPlus } from 'lucide-react';
import { EMPLEADOS_INICIALES } from '../data/mock';
import '../styles/modules.css';

function calcularPlanillaQuincenal(salarioMensual) {
  const quincenal = salarioMensual / 2;
  const isss = Math.min(quincenal * 0.03, 15.0);
  const afp = quincenal * 0.0725;
  const gravado = quincenal - isss - afp;

  let renta = 0;
  if (gravado > 1019.05) {
    renta = (gravado - 1019.05) * 0.3 + 144.28;
  } else if (gravado > 447.62) {
    renta = (gravado - 447.62) * 0.2 + 30.0;
  } else if (gravado > 236.0) {
    renta = (gravado - 236.0) * 0.1 + 8.83;
  }

  const liquido = quincenal - isss - afp - renta;
  return { quincenal, isss, afp, renta, liquido };
}

export default function Nomina() {
  const [empleados, setEmpleados] = useState(EMPLEADOS_INICIALES);
  const [nombre, setNombre] = useState('');
  const [cargo, setCargo] = useState('Barista');
  const [salario, setSalario] = useState(450);

  const agregarEmpleado = async (e) => {
    e.preventDefault();
    if (!nombre.trim()) return;

    const nuevo = {
      id_empleado: empleados.length + 1,
      nombre: nombre.trim(),
      cargo,
      salario_mensual: Number(salario),
    };

    try {
      await fetch('/api/nomina', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nuevo),
      });
    } catch {
      // Actualiza tabla local
    }

    setEmpleados((prev) => [...prev, nuevo]);
    setNombre('');
  };

  return (
    <section>
      <div className="section-header">
        <h3>Recursos Humanos y Planilla Quincenal (El Salvador)</h3>
      </div>

      <form className="module-card" style={{ marginBottom: '1.5rem' }} onSubmit={agregarEmpleado}>
        <h4>
          <Users size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Registrar Colaborador
        </h4>
        <div className="form-grid">
          <div className="field-box">
            <label>Nombre completo</label>
            <input
              type="text"
              placeholder="Ej. Sofía Martínez"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>
          <div className="field-box">
            <label>Cargo</label>
            <select value={cargo} onChange={(e) => setCargo(e.target.value)}>
              <option value="Barista">Barista</option>
              <option value="Cajero">Cajero</option>
              <option value="Gerente">Gerente</option>
            </select>
          </div>
          <div className="field-box">
            <label>Salario Mensual ($)</label>
            <input
              type="number"
              min="365"
              step="0.01"
              value={salario}
              onChange={(e) => setSalario(e.target.value)}
            />
          </div>
        </div>
        <button type="submit" className="btn-primary">
          <UserPlus size={18} />
          Agregar a Planilla
        </button>
      </form>

      <div className="table-card">
        <table className="inventory-table">
          <thead>
            <tr>
              <th>Empleado</th>
              <th>Cargo</th>
              <th>Devengado Quinc.</th>
              <th>ISSS (3%)</th>
              <th>AFP (7.25%)</th>
              <th>Renta (ISR)</th>
              <th>Líquido a Pagar</th>
            </tr>
          </thead>
          <tbody>
            {empleados.map((emp) => {
              const calc = calcularPlanillaQuincenal(emp.salario_mensual);
              return (
                <tr key={emp.id_empleado}>
                  <td><strong>{emp.nombre}</strong></td>
                  <td>{emp.cargo}</td>
                  <td>${calc.quincenal.toFixed(2)}</td>
                  <td>-${calc.isss.toFixed(2)}</td>
                  <td>-${calc.afp.toFixed(2)}</td>
                  <td>-${calc.renta.toFixed(2)}</td>
                  <td>
                    <span className="status-pill status-ok">
                      ${calc.liquido.toFixed(2)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}