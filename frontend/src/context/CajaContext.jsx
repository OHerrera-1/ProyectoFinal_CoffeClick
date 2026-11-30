import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

// Turno de caja abierto del usuario de la sesión. Se consulta al backend (no se guarda en el
// navegador): así un cajero nunca cobra en el turno de otro, aunque usen la misma computadora.
const CajaContext = createContext(null);

const PUEDEN_COBRAR = ['cajero', 'administrador'];

export function CajaProvider({ children }) {
  const { user } = useAuth();
  const [turno, setTurno] = useState(null);

  const refrescarTurno = useCallback(async () => {
    if (!user || !user.empleado_id || !PUEDEN_COBRAR.includes(user.rol)) {
      setTurno(null);
      return;
    }
    try {
      setTurno(await api.get('/caja/turnos/abierto'));
    } catch {
      setTurno(null); // 404 = no tiene turno abierto
    }
  }, [user]);

  useEffect(() => { refrescarTurno(); }, [refrescarTurno]);

  return (
    <CajaContext.Provider value={{ turno, guardarTurno: setTurno, refrescarTurno }}>
      {children}
    </CajaContext.Provider>
  );
}

export function useCaja() {
  return useContext(CajaContext);
}
