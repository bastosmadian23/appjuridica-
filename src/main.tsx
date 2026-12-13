import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './estilos.css';

// El service worker permite instalar la app y usarla sin conexión.
// No se registra si la app corre dentro de un marco (por ejemplo, una demo embebida).
if ('serviceWorker' in navigator && window.top === window.self) {
  try {
    registerSW({ immediate: true });
  } catch {
    // Sin service worker la app funciona igual, sólo que no offline.
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
