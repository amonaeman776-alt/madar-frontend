import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './app/App.jsx';
import { openDb, requestPersistentStorage } from './db/index.js';
import './styles/tokens.css';
import './styles/global.css';

registerSW({ immediate: true });
openDb().catch(() => {});
requestPersistentStorage();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
