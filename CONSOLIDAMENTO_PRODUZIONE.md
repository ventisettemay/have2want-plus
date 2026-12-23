# Consolidamento in una sola versione ufficiale

Analisi misurata il 23 dicembre 2026. Nessun merge è stato eseguito: questo
documento è una proposta operativa.

---

## 1. Fotografia attuale

| Luogo | Cosa serve | Contiene PR #4 (meteo) | Contiene PR #5 (globo/contenuti) | Contiene lavoro esercente |
|---|---|---|---|---|
| `have2want-plus.ventisettemay.workers.dev` | `App-CJOMHT5V.js` | sì | no | no |
| `main-have2want-plus.ventisettemay.workers.dev` | `index-6AfpJMkK.js` (build vecchia) | no | no | no |
| `have2want-plus.onrender.com` | `index-CHD1T28f.js` | no | no | no |
| `main` (locale, `2af6c93`) | — | no | no | **sì, non committato** |

Conseguenza: **nessun host serve `main`, e nessun host serve il lavoro esercente.**
La produzione Cloudflare è il ramo `feat/meteo-neve-barra`.

Prova usata: presenza delle stringhe `btn-meteo-toggle-controls` (barra meteo),
`rotating-dock` (dock PR #5), `Crea scheda e QR` (lavoro locale) nei bundle serviti.

---

## 2. PR #4 — `feat/meteo-neve-barra` → `main`

| Dato | Valore |
|---|---|
| Stato | aperta, non draft, `mergeable_state: clean` |
| Commit | 2 |
| File | 8 (+1564 / −159) |
| Aree | `MeteoMapView.jsx`, `Urbano3D.jsx`, `routingService.ts`, `voiceGuidance.ts` (nuovo), `weatherService.js`, 3 test |
| Conflitti con il lavoro esercente | **nessuno** |
| Conflitti con PR #5 | `MeteoMapView.jsx`, `weatherService.js`, `tests/meteo_navigazione.test.ts` |

Contenuto: livello neve reale e barra meteo unica a scomparsa. È già ciò che gira
in produzione, quindi mergiarla **non cambia nulla per gli utenti**: allinea
soltanto il ramo alla realtà.

## 3. PR #5 — `lavoro` → `main`

| Dato | Valore |
|---|---|
| Stato | aperta, **draft**, `mergeable_state: clean` |
| Commit | 23 |
| File | 108 (+10530 / −3947) |
| Aree | Globo3D, MeteoMapView, weatherService, InvertedTPages, App, MapView3DContainer, server.ts, archivio |
| Conflitti con il lavoro esercente | `MapView3DContainer.jsx`, `InvertedTPages.tsx` (due punti piccoli) |
| Conflitti con PR #4 | `MeteoMapView.jsx`, `weatherService.js`, test meteo |

Contiene lavoro già richiesto in passato e **non da rifare**:

- `src/components/have2want/TrackTrickCollageBackdrop.tsx` (374 righe) + 16 immagini in `public/track-trick/`
- `src/components/have2want/ProdottiMondoPage.tsx` (417 righe)
- `src/lib/clientAuthHeaders.ts`, `src/lib/priceLockClient.ts` (dipendenze Km0)
- `VetrinaKmZero.tsx` (+138 / −12), `GlobalMarketplaceView.tsx`, `RotatingDockBar.tsx`
- `server.ts` riallineato (+458 / −3)

### Il punto delicato

PR #5 **non contiene** la barra meteo di PR #4: nella sua versione di
`MeteoMapView.jsx` la stringa `btn-meteo-toggle-controls` è assente, mentre in
PR #4 è presente. Non è quindi un sovrainsieme: le due PR vanno riconciliate a
mano, non scelte.

---

## 4. Ordine proposto

### Fase A — configurazione (richiede te)

1. Segreto `FIREBASE_SERVICE_ACCOUNT_JSON` sul Worker.
2. Variabile `APP_URL`.
3. Verifica: `/api/health` → `firebaseCustomAuthConfigured: true`.

Vedi `ATTIVAZIONE_PRODUZIONE.md`.

### Fase B — allineare `main` alla realtà

4. Merge di PR #4 in `main` (nessun conflitto con il lavoro esercente).
5. Verifica: `tsc`, suite, build.

### Fase C — PR #5

6. Rebase di `lavoro` su `main` aggiornato.
7. Conflitti attesi e regola di risoluzione:

| File | Regola |
|---|---|
| `MeteoMapView.jsx` | tenere la struttura di PR #5 **più** la barra di PR #4 (`btn-meteo-toggle-controls`, "Nascondi controlli meteo") |
| `weatherService.js` | tenere la versione PR #5 e verificare che `Griglia neve non disponibile` resti presente |
| `tests/meteo_navigazione.test.ts` | unire i due insiemi di asserzioni, non sceglierne uno |

8. Se il conflitto è più ampio del previsto, spezzare PR #5 in due PR: (a) globo e
   stabilità, (b) contenuti (backdrop, ProdottiMondo, Km0). Consigliato comunque,
   perché 108 file in un colpo solo non sono revisionabili.

### Fase D — lavoro esercente

9. Branch `feat/esercente-qr` con: `shopIdentity`, `merchantShopPayload`, due passi
   in `BusinessSponsorModal`, upsert in `MapView3DContainer`, pagina pubblica, QR,
   deep link, marchio di versione, test.
10. Rebase su `main` dopo la Fase C: conflitti attesi solo in
    `MapView3DContainer.jsx` (funzione `handleAddSponsoredBusiness`) e
    `InvertedTPages.tsx` (tipo del prop). Regola: tenere entrambe le modifiche.
11. Verifica completa, poi merge.

### Fase E — una sola versione ufficiale

12. Host unico: **Cloudflare Workers** (latenza misurata ~0,3 s contro i ~22 s di
    cold start di Render). Render va spento o messo in sola lettura.
13. Deploy da `main` con `npm run deploy` (passa dal `deploy-guard`).
14. `npm run check-live` deve dare ✓. Fino a quel momento la produzione non è
    considerata ufficiale.

### Fase F — collaudo

15. Collaudo in `ATTIVAZIONE_PRODUZIONE.md`, punti 1-9.

---

## 5. Decisioni che richiedono il tuo intervento

| # | Decisione | Opzioni |
|---|---|---|
| 1 | Segreto Firebase | caricarlo tu in console (non passa da me) |
| 2 | `APP_URL` | console oppure `wrangler.toml` |
| 3 | PR #4 | mergiare ora |
| 4 | PR #5 | mergiare dopo rebase, oppure spezzare in due |
| 5 | Host unico | Cloudflare (consigliato) o Render |
| 6 | Multi-sede esercente | un negozio per esercente, o più sedi (cambia la forma dell'id) |

---

## 6. Rischi

| Rischio | Mitigazione |
|---|---|
| Conflitto MeteoMapView fra #4 e #5 risolto male | dopo il rebase, grep di `btn-meteo-toggle-controls` e `Griglia neve non disponibile` nel file risolto |
| Deploy da ramo | deploy solo da `main`, `deploy-guard` + `check-live` |
| Due host con due build | Fase E, punto 12 |
| Build da albero sporco in produzione | `check-live` rifiuta `dirty: true` |
| Perdita del lavoro esercente | è in locale, non committato: prima di ogni rebase va messo su un branch dedicato |
