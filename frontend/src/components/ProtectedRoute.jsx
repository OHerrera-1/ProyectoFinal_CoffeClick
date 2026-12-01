import React from 'react';
import { Navigate } from 'react-router-dom';
import { Spinner } from 'reactstrap';
import { useAuth } from '../context/AuthContext';

// Protege una ruta: exige sesión y, si se indican, uno de los roles permitidos.
// El backend vuelve a verificar el rol en cada petición; esto solo ordena la navegación.
export default function ProtectedRoute({ children, roles }) {
  const { user, verificando } = useAuth();

  if (verificando) {
    return <div className="d-grid vh-100" style={{ placeItems: 'center' }}><Spinner /></div>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (roles && !roles.includes(user.rol)) {
    return <Navigate to="/" replace />;
  }
  return children;
}
