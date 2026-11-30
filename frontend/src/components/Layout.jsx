import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Coffee,
  LayoutDashboard,
  ShoppingCart,
  Receipt,
  Package,
  Truck,
  Wallet,
  UserCheck,
  Users,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import '../styles/layout.css';
import '../styles/login.css';

export default function Layout() {
  const { user, logout } = useAuth();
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
            <div className="brand-icon">
              <Coffee size={22} />
            </div>
            <div>
              <div className="brand-title">CoffeClick</div>
              <div className="brand-sub">Cafetería Artesanal</div>
            </div>
          </div>

          <nav className="nav-list">
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <LayoutDashboard size={18} />
              <span>Inicio</span>
            </NavLink>

            <NavLink to="/ventas" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <ShoppingCart size={18} />
              <span>Ventas (POS)</span>
            </NavLink>

            <NavLink to="/facturas" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Receipt size={18} />
              <span>Facturas</span>
            </NavLink>

            <NavLink to="/inventario" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Package size={18} />
              <span>Inventario</span>
            </NavLink>

            <NavLink to="/compras" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Truck size={18} />
              <span>Compras</span>
            </NavLink>

            <NavLink to="/caja" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Wallet size={18} />
              <span>Caja y Flujos</span>
            </NavLink>

            <NavLink to="/empleados" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <UserCheck size={18} />
              <span>Empleados</span>
            </NavLink>

            <NavLink to="/nomina" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Users size={18} />
              <span>Nómina</span>
            </NavLink>
          </nav>
        </div>

        <div className="sidebar-footer">
          Sucursal San Salvador · {user?.email}
        </div>
      </aside>

      <main className="main-area">
        <header className="floating-bar">
          <div className="welcome-info">
            <h2>Hola, {user?.nombre || 'Equipo'}</h2>
            <p style={{ textTransform: 'capitalize' }}>{fechaHoy}</p>
          </div>
          <div className="bar-actions">
            <span className="role-pill">{user?.rol || 'Staff'}</span>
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