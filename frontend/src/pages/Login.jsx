import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Spinner } from 'reactstrap';
import Logo from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import '../styles/login.css';

// Solo en desarrollo: accesos rápidos a los usuarios que crea `npm run seed`
const USUARIOS_DEMO = [
  { rol: 'Administrador', email: 'admin@coffeclick.sv', password: 'Admin2026' },
  { rol: 'Propietario', email: 'propietario@coffeclick.sv', password: 'Dueno2026' },
  { rol: 'Cajero', email: 'cajero@coffeclick.sv', password: 'Cajero2026' },
  { rol: 'Barista', email: 'barista@coffeclick.sv', password: 'Barista2026' },
];

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const { user, login } = useAuth();
  const navigate = useNavigate();

  if (user) return <Navigate to="/" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Completá tu correo y contraseña para ingresar.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      setPassword('');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="login-wrapper">
      <div className="login-split">
        <aside className="login-brand">
          <Logo size={56} />
          <h1>CoffeClick</h1>
          <p className="login-lema">Del grano a la taza, cada centavo cuenta.</p>
          <ul className="login-puntos">
            <li>Punto de venta con FCF y CCF</li>
            <li>Inventario por recetas</li>
            <li>Caja con cierre ciego</li>
            <li>Ganancias y recomendaciones</li>
          </ul>
          <span className="login-origen">Café de especialidad · El Salvador</span>
        </aside>

        <div className="login-card">
          <div className="login-header">
            <h2>Iniciar sesión</h2>
            <p>Tu rol y permisos se asignan según tu usuario.</p>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="email">Correo</label>
              <input id="email" type="email" autoComplete="username" value={email}
                onChange={(e) => setEmail(e.target.value)} placeholder="usuario@coffeclick.sv" />
            </div>

            <div className="form-group">
              <label htmlFor="password">Contraseña</label>
              <input id="password" type="password" autoComplete="current-password" value={password}
                onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </div>

            {error && <div className="login-error" role="alert">{error}</div>}

            <button type="submit" className="btn-submit" disabled={enviando}>
              {enviando ? <Spinner size="sm" /> : 'Ingresar'}
            </button>
          </form>

          {import.meta.env.DEV && (
            <div className="login-demo">
              <span>Usuarios de prueba (solo en desarrollo)</span>
              <div className="role-selector">
                {USUARIOS_DEMO.map((u) => (
                  <button key={u.email} type="button" className="role-btn"
                    onClick={() => { setEmail(u.email); setPassword(u.password); setError(''); }}>
                    {u.rol}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
