import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import * as maplibregl from 'maplibre-gl';
import mapLibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { H2WProvider } from './lib/h2wContext';
import { firebaseConfigError } from './lib/firebase';
import 'maplibre-gl/dist/maplibre-gl.css';
import './index.css';

if (typeof maplibregl.setWorkerUrl === 'function' && mapLibreWorkerUrl) {
  maplibregl.setWorkerUrl(mapLibreWorkerUrl);
}

try {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        {firebaseConfigError && (
          <div
            role="alert"
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              zIndex: 9999,
              background: '#7c2d12',
              color: '#fff',
              padding: '8px 12px',
              fontSize: 12,
              fontFamily: 'system-ui, sans-serif',
            }}
          >
            {firebaseConfigError}
          </div>
        )}
        <H2WProvider>
          <App />
        </H2WProvider>
      </ErrorBoundary>
    </StrictMode>,
  );
} catch (err: any) {
  const root = document.getElementById('root');
  if (root) {
    root.innerHTML = `<div style="padding:24px;background:#05070f;color:#ff5555;font-family:sans-serif;height:100vh;box-sizing:border-box;"><h3>Errore di Avvio Applet</h3><pre style="white-space:pre-wrap;font-size:12px;">${err?.message || err}</pre></div>`;
  }
}



