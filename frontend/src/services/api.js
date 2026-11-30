// Cliente HTTP central: todas las pantallas consumen la API REST desde aquí.
// Agrega el token de sesión a cada petición y avisa a la app si la sesión expiró.
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/$/, '');

const TOKEN_KEY = 'coffeclick_token';

export const sesion = {
  obtenerToken: () => localStorage.getItem(TOKEN_KEY),
  guardarToken: (token) => localStorage.setItem(TOKEN_KEY, token),
  borrarToken: () => localStorage.removeItem(TOKEN_KEY),
};

// Error con el código HTTP y el cuerpo que devolvió el backend
export class ApiError extends Error {
  constructor(mensaje, status, datos = null) {
    super(mensaje);
    this.name = 'ApiError';
    this.status = status;
    this.datos = datos;
  }
}

const cabecerasAuth = () => {
  const token = sesion.obtenerToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// Si el backend responde 401, la sesión ya no es válida: la app vuelve al login
const revisarSesion = (respuesta, ruta) => {
  if (respuesta.status === 401 && !ruta.startsWith('/auth/login')) {
    window.dispatchEvent(new Event('sesion-expirada'));
  }
};

export async function apiRequest(ruta, { method = 'GET', body, signal } = {}) {
  let respuesta;
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...cabecerasAuth(),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('No se pudo conectar con el servidor. Verificá que el backend esté encendido.', 0);
  }

  revisarSesion(respuesta, ruta);

  let datos = null;
  try {
    datos = await respuesta.json();
  } catch {
    datos = null; // respuesta sin cuerpo JSON
  }

  if (!respuesta.ok) {
    throw new ApiError(datos?.error || `Error ${respuesta.status} en la solicitud`, respuesta.status, datos);
  }
  return datos;
}

// Atajos por verbo HTTP (patrón REST)
export const api = {
  get: (ruta, opciones) => apiRequest(ruta, opciones),
  post: (ruta, body) => apiRequest(ruta, { method: 'POST', body }),
  put: (ruta, body) => apiRequest(ruta, { method: 'PUT', body }),
  patch: (ruta, body) => apiRequest(ruta, { method: 'PATCH', body }),
  delete: (ruta) => apiRequest(ruta, { method: 'DELETE' }),
};

// Igual que fetch(), pero con el token de sesión. Lo usan las pantallas que llaman a fetch directamente.
export async function authFetch(url, opciones = {}) {
  const respuesta = await fetch(url, {
    ...opciones,
    headers: { ...(opciones.headers || {}), ...cabecerasAuth() },
  });
  revisarSesion(respuesta, url.replace(API_URL, ''));
  return respuesta;
}

// ---------- Utilidades de formato ----------
export const dinero = (valor) => {
  const n = Number(valor || 0);
  return `${n < 0 ? '−' : ''}$${Math.abs(n).toFixed(2)}`;
};

export const fechaCorta = (valor) => (valor
  ? new Date(valor).toLocaleDateString('es-SV', { day: '2-digit', month: 'short', year: 'numeric' })
  : '—');

export const fechaHora = (valor) => (valor
  ? new Date(valor).toLocaleString('es-SV', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
  : '—');

export const hoyISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const METODOS_PAGO = [
  { valor: 'efectivo', etiqueta: 'Efectivo' },
  { valor: 'tarjeta', etiqueta: 'Tarjeta' },
  { valor: 'bitcoin', etiqueta: 'Bitcoin' },
  { valor: 'chivo_wallet', etiqueta: 'Chivo Wallet' },
];

export const etiquetaMetodo = (valor) => METODOS_PAGO.find((m) => m.valor === valor)?.etiqueta || valor;

export const ROLES = {
  administrador: 'Administrador',
  cajero: 'Cajero',
  barista: 'Barista',
  propietario: 'Propietario',
};
