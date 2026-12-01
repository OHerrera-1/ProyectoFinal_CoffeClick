// Los estilos globales van ANTES que App: Bootstrap primero y luego el tema propio,
// así los estilos de cada pantalla (importados por App) sobrescriben a Bootstrap.
import 'bootstrap/dist/css/bootstrap.min.css';
// Tipografías del tema, incluidas en el proyecto (funcionan sin internet)
import '@fontsource/playfair-display/600.css';
import '@fontsource/playfair-display/600-italic.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import './styles/theme.css';
import './styles/erp.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
