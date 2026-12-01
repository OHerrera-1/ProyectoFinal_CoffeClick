import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Spinner } from 'reactstrap';
import { AuthProvider } from './context/AuthContext';
import { CajaProvider } from './context/CajaContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout, { MENU } from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Inventario from './pages/Inventario';
import Productos from './pages/Productos';
import Ventas from './pages/Ventas';
import Facturas from './pages/Facturas';
import Clientes from './pages/Clientes';
import Caja from './pages/Caja';
import Compras from './pages/Compras';
import Empleados from './pages/Empleados';
import Nomina from './pages/Nomina';
import Usuarios from './pages/Usuarios';
import Auditoria from './pages/Auditoria';

// Reportes usa la librería de gráficas (pesada): se descarga solo cuando se abre la pantalla
const Reportes = lazy(() => import('./pages/Reportes'));

const PAGINAS = {
  '/ventas': Ventas,
  '/caja': Caja,
  '/facturas': Facturas,
  '/clientes': Clientes,
  '/inventario': Inventario,
  '/productos': Productos,
  '/compras': Compras,
  '/empleados': Empleados,
  '/nomina': Nomina,
  '/reportes': Reportes,
  '/auditoria': Auditoria,
  '/usuarios': Usuarios,
};

export default function App() {
  return (
    <AuthProvider>
      <CajaProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />

            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              {/* Cada ruta usa los mismos roles que su opción del menú */}
              {MENU.filter((item) => PAGINAS[item.to]).map(({ to, roles }) => {
                const Pagina = PAGINAS[to];
                return (
                  <Route
                    key={to}
                    path={to.slice(1)}
                    element={(
                      <ProtectedRoute roles={roles}>
                        <Suspense fallback={<Spinner />}><Pagina /></Suspense>
                      </ProtectedRoute>
                    )}
                  />
                );
              })}
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </CajaProvider>
    </AuthProvider>
  );
}
