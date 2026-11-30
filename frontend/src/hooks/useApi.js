import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';

// Hook personalizado: carga datos de una ruta GET y expone { datos, cargando, error, recargar }.
// Cancela la petición anterior si la ruta cambia o el componente se desmonta.
export default function useApi(ruta, valorInicial = null) {
  const [datos, setDatos] = useState(valorInicial);
  const [cargando, setCargando] = useState(Boolean(ruta));
  const [error, setError] = useState('');
  const controlador = useRef(null);

  const recargar = useCallback(async () => {
    if (!ruta) return;
    controlador.current?.abort();
    const actual = new AbortController();
    controlador.current = actual;

    setCargando(true);
    setError('');
    try {
      const respuesta = await api.get(ruta, { signal: actual.signal });
      if (!actual.signal.aborted) setDatos(respuesta);
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    } finally {
      if (!actual.signal.aborted) setCargando(false);
    }
  }, [ruta]);

  useEffect(() => {
    recargar();
    return () => controlador.current?.abort();
  }, [recargar]);

  return { datos, setDatos, cargando, error, recargar };
}
