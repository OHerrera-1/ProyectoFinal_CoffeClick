import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Package, LogOut, ShoppingCart, Receipt, Users, Wallet,
  Banknote, Truck, Contact, BookOpen, TrendingUp, ShieldCheck, UserCog,
} from 'lucide-react';
import Logo from './Logo';
import { useAuth } from '../context/AuthContext';
import { useCaja } from '../context/CajaContext';
import { ROLES } from '../services/api';
import '../styles/layout.css';
import '../styles/login.css';

const TODOS = ['administrador', 'cajero', 'barista', 'propietario'];

// Menú lateral: cada rol solo ve los módulos que le corresponden.
// App.jsx usa estos mismos roles para proteger cada ruta.
export const MENU = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, roles: TODOS },
  { to: '/ventas', label: 'Punto de venta', icon: ShoppingCart, roles: ['administrador', 'cajero'] },
  { to: '/caja', label: 'Caja', icon: Banknote, roles: ['administrador', 'cajero', 'propietario'] },
  { to: '/facturas', label: 'Facturas', icon: Receipt, roles: ['administrador', 'cajero', 'propietario'] },
  { to: '/clientes', label: 'Clientes', icon: Contact, roles: ['administrador', 'cajero'] },
  { to: '/inventario', label: 'Inventario', icon: Package, roles: ['administrador', 'barista'] },
  { to: '/productos', label: 'Menú y recetas', icon: BookOpen, roles: ['administrador', 'barista'] },
  { to: '/compras', label: 'Compras', icon: Truck, roles: ['administrador', 'propietario'] },
  { to: '/empleados', label: 'Empleados', icon: Users, roles: ['administrador'] },
  { to: '/nomina', label: 'Nómina', icon: Wallet, roles: ['administrador', 'propietario'] },
  { to: '/reportes', label: 'Ganancias', icon: TrendingUp, roles: ['administrador', 'propietario'] },
  { to: '/auditoria', label: 'Auditoría', icon: ShieldCheck, roles: ['administrador', 'propietario'] },
  { to: '/usuarios', label: 'Usuarios', icon: UserCog, roles: ['administrador'] },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { turno } = useCaja();
  const navigate = useNavigate();

  const fechaHoy = new Date().toLocaleDateString('es-SV', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <div className="brand-box">
            <Logo size={42} />
            <div>
              <div className="brand-title">CoffeClick</div>
              <div className="brand-sub">Cafetería Artesanal</div>
            </div>
          </div>

          <nav className="nav-list">
            {MENU.filter((item) => item.roles.includes(user?.rol)).map(({ to, label, icon: Icono, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Icono size={18} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div>{user?.email}</div>
          {['cajero', 'administrador'].includes(user?.rol) && (
            <div>{turno ? `Turno #${turno.id} abierto` : 'Sin turno de caja abierto'}</div>
          )}
        </div>
      </aside>

      <main className="main-area">
        <header className="floating-bar">
          <div className="welcome-info">
            <h2>Hola, {user?.nombre || 'Equipo'}</h2>
            <p style={{ textTransform: 'capitalize' }}>{fechaHoy}</p>
          </div>
          <div className="bar-actions">
            <span className="role-pill">{ROLES[user?.rol] || 'Staff'}</span>
            <button type="button" className="btn-logout" onClick={handleLogout}>
              <LogOut size={16} />
              <span>Salir</span>
            </button>
          </div>
        </header>

        <Outlet />
      </main>
    </div>
  );
}
