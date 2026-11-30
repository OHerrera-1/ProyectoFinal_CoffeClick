import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, sesion } from '../services/api';

// Sesión real: el backend valida correo y contraseña y devuelve un token JWT.
// El rol viene del servidor; el usuario no puede elegirlo.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [verificando, setVerificando] = useState(Boolean(sesion.obtenerToken()));

  const logout = useCallback(() => {
    sesion.borrarToken();
    setUser(null);
  }, []);

  // Al abrir la app con un token guardado, se confirma con el backend que siga vigente
  useEffect(() => {
    if (!sesion.obtenerToken()) return;
    const verificar = async () => {
      try {
        setUser(await api.get('/auth/me'));
      } catch {
        logout();
      } finally {
        setVerificando(false);
      }
    };
    verificar();
  }, [logout]);

  // Cualquier respuesta 401 del backend cierra la sesión
  useEffect(() => {
    window.addEventListener('sesion-expirada', logout);
    return () => window.removeEventListener('sesion-expirada', logout);
  }, [logout]);

  const login = async (email, password) => {
    const { token, usuario } = await api.post('/auth/login', { email, password });
    sesion.guardarToken(token);
    setUser(usuario);
    return usuario;
  };

  return (
    <AuthContext.Provider value={{ user, verificando, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
