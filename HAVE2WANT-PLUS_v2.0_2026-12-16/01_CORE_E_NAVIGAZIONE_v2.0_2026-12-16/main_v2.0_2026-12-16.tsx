import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import * as maplibregl from 'maplibre-gl';
import mapLibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { ErrorBoundary } from './components/ErrorBoundary';
import { H2WProvider } from './lib/h2wContext';
import { firebaseConfigError, initFirebase, resolveFirebaseApiKey } from './lib/firebase';
import 'maplibre-gl/dist/maplibre-gl.css';
import './index.css';
import { logBuildInfo } from './lib/buildInfo';

logBuildInfo();

if (typeof maplibregl.setWorkerUrl === 'function' && mapLibreWorkerUrl) {
  maplibregl.setWorkerUrl(mapLibreWorkerUrl);
}

function renderFatal(err: any) {
  const root = document.getElementById('root');
  if (!root) return;
  const box = document.createElement('div');
  box.setAttribute('style', 'padding:24px;background:#05070f;color:#ff5555;font-family:system-ui,sans-serif;min-height:100vh;box-sizing:border-box;');
  const title = document.createElement('h3');
  title.textContent = 'Errore di Avvio Applet';
  const pre = document.createElement('pre');
  pre.setAttribute('style', 'white-space:pre-wrap;word-break:break-word;font-size:12px;');
  pre.textContent = String(err?.message || err);
  box.appendChild(title);
  box.appendChild(pre);
  root.textContent = '';
  root.appendChild(box);
}

async function bootstrap() {
  // La apiKey può arrivare dal build o, in mancanza, dal Worker a runtime.
  initFirebase(await resolveFirebaseApiKey());

  // Import dopo l'init: i moduli dell'app leggono auth/db già valorizzati.
  const { default: App } = await import('./App');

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
}

bootstrap().catch(renderFatal);
