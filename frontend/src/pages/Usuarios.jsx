import React, { useState } from 'react';
import {
  Alert, Badge, Button, Card, CardBody, CardTitle, Col, Form, Input, Label, Row, Spinner, Table,
} from 'reactstrap';
import { api, fechaHora, ROLES } from '../services/api';
import useApi from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';

const USUARIO_VACIO = { nombre: '', email: '', password: '', rol: 'propietario', empleado_id: '' };

const DESCRIPCION_ROL = {
  administrador: 'Todo el sistema, anula facturas y gestiona usuarios.',
  cajero: 'Punto de venta, su propio turno de caja y clientes.',
  barista: 'Inventario, recetas y ajustes de stock con motivo.',
  propietario: 'Ganancias, evaluaciones, reportes y auditoría (solo lectura).',
};

export default function Usuarios() {
  const { user } = useAuth();
  const { datos: usuarios, cargando, error, recargar } = useApi('/usuarios', []);
  const { datos: empleados } = useApi('/nomina/empleados', []);
  const [formulario, setFormulario] = useState(USUARIO_VACIO);
  const [errorForm, setErrorForm] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [guardando, setGuardando] = useState(false);

  const cambiar = (campo) => (e) => setFormulario({ ...formulario, [campo]: e.target.value });
  
  const crear = async (evento) => {
  evento.preventDefault();
  if (guardando) return;

  setGuardando(true);
  setErrorForm('');
  setMensaje('');

  try {
    const usuario = await api.post('/usuarios', {
      ...formulario,
      empleado_id: formulario.empleado_id ? Number(formulario.empleado_id) : null,
    });

    setMensaje(`Usuario ${usuario.email} guardado.`);
    setFormulario(USUARIO_VACIO);
    await recargar();
  } catch (err) {
    setErrorForm(err.message);
  } finally {
    setGuardando(false);
  }
};

  const cambiarEstado = async (u) => {
    try {
      await api.patch(`/usuarios/${u.id}`, { es_activo: !u.es_activo });
      recargar();
    } catch (err) {
      setErrorForm(err.message);
    }
  };

  const restablecer = async (u) => {
    const nueva = window.prompt(`Nueva contraseña para ${u.email} (mínimo 8 caracteres con letras y números):`);
    if (!nueva) return;
    try {
      await api.patch(`/usuarios/${u.id}`, { password: nueva });
      setMensaje(`Contraseña de ${u.email} actualizada.`);
    } catch (err) {
      setErrorForm(err.message);
    }
  };

  return (
    <section>
      <div className="erp-header">
        <div>
          <h1>Usuarios y permisos</h1>
          <p>Cada usuario entra con su correo y contraseña; lo que puede hacer depende de su rol.</p>
        </div>
      </div>

      <Row className="g-4">
        <Col lg={4}>
          <Card className="erp-card">
            <CardBody>
              <CardTitle tag="h2">Nuevo usuario</CardTitle>
              {errorForm && <Alert fade={false} color="danger">{errorForm}</Alert>}
              {mensaje && <Alert fade={false} color="success">{mensaje}</Alert>} 
            <Form onSubmit={crear}>
  <fieldset disabled={guardando}>
    <Row className="g-3">
      <Col md={12}>
        <Label className="form-label" for="u-nombre">Nombre</Label>
        <Input
          id="u-nombre"
          required
          maxLength={150}
          value={formulario.nombre}
          onChange={cambiar('nombre')}
        />
      </Col>

      <Col md={12}>
        <Label className="form-label" for="u-email">Correo</Label>
        <Input
          id="u-email"
          type="email"
          required
          maxLength={120}
          value={formulario.email}
          onChange={cambiar('email')}
        />
      </Col>

      <Col md={12}>
        <Label className="form-label" for="u-pass">Contraseña inicial</Label>
        <Input
          id="u-pass"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={formulario.password}
          onChange={cambiar('password')}
        />
        <div className="small text-mocha mt-1">Mínimo 8 caracteres, con letras y números.</div>
      </Col>

      <Col md={12}>
        <Label className="form-label" for="u-rol">Rol</Label>
        <Input id="u-rol" type="select" value={formulario.rol} onChange={cambiar('rol')}>
          {Object.entries(ROLES).map(([valor, etiqueta]) => (
            <option key={valor} value={valor}>{etiqueta}</option>
          ))}
        </Input>
        <div className="small text-mocha mt-1">{DESCRIPCION_ROL[formulario.rol]}</div>
      </Col>

      <Col md={12}>
        <Label className="form-label" for="u-emp">
          Empleado vinculado {formulario.rol === 'cajero' && '(requerido)'}
        </Label>
        <Input
          id="u-emp"
          type="select"
          required={formulario.rol === 'cajero'}
          value={formulario.empleado_id}
          onChange={cambiar('empleado_id')}
        >
          <option value="">Ninguno</option>
          {empleados.map((e) => (
            <option key={e.id} value={e.id}>{e.nombre} {e.apellido} ({e.cargo})</option>
          ))}
        </Input>
      </Col>
    </Row>

    <Button type="submit" color="primary" className="mt-3">
      {guardando ? 'Guardando...' : 'Crear usuario'}
    </Button>
  </fieldset>
</Form>
            </CardBody>
          </Card>
        </Col>
        <Col lg={8}>
          <Card className="erp-card">
            <CardBody>
              {error && <Alert fade={false} color="danger">{error}</Alert>}
              {cargando ? <Spinner /> : (
                <Table className="erp-table" hover responsive>
                  <thead><tr><th>Usuario</th><th>Rol</th><th>Empleado</th><th>Último acceso</th><th>Estado</th><th /></tr></thead>
                  <tbody>
                    {usuarios.map((u) => (
                      <tr key={u.id}>
                        <td><strong>{u.nombre}</strong><div className="small text-mocha">{u.email}</div></td>
                        <td><Badge color={u.rol === 'propietario' ? 'success' : u.rol === 'administrador' ? 'primary' : 'secondary'}>{ROLES[u.rol]}</Badge></td>
                        <td>{u.empleado ? `${u.empleado.nombre} ${u.empleado.apellido}` : '—'}</td>
                        <td>{fechaHora(u.ultimo_acceso)}</td>
                        <td>{u.es_activo ? 'Activo' : 'Desactivado'}{u.bloqueado_hasta && new Date(u.bloqueado_hasta) > new Date() && ' · bloqueado'}</td>
                        <td className="text-end text-nowrap">
                          <Button size="sm" color="primary" outline className="me-2" onClick={() => restablecer(u)}>Contraseña</Button>
                          {u.id !== user.id && (
                            <Button size="sm" color={u.es_activo ? 'danger' : 'success'} outline onClick={() => cambiarEstado(u)}>
                              {u.es_activo ? 'Desactivar' : 'Activar'}
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </section>
  );
}
