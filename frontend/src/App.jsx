import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Inventario from './pages/Inventario';
import Ventas from './pages/Ventas';
import Facturas from './pages/Facturas';
import Compras from './pages/Compras';
import Caja from './pages/Caja';
import Empleados from './pages/Empleados';
import Nomina from './pages/Nomina';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login/>} />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout/>
              </ProtectedRoute>
            }
          >
            <Route index element={<Dashboard/>} />
            <Route path="ventas" element={<Ventas/>} />
            <Route path="facturas" element={<Facturas/>} />
            <Route path="inventario" element={<Inventario/>} />
            <Route path="compras" element={<Compras/>} />
            <Route path="caja" element={<Caja/>} />
            <Route path="empleados" element={<Empleados/>} />
            <Route path="nomina" element={<Nomina/>} />
          </Route>

          <Route path="*" element={<Navigate replace to="/"/>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}