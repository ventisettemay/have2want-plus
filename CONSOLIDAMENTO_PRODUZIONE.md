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

---

## 7. Esito del consolidamento locale (23 dicembre 2026)

Eseguito in locale, senza push, senza deploy, senza attivazione del servizio.
Ramo unico: `consolidato` (`dacafff`), costruito così:

| Passo | Commit | Contenuto |
|---|---|---|
| base | `2af6c93` | `main` |
| PR #4 | `1a62acb` | livello neve reale, barra meteo unica, voce guida |
| PR #5 parte 1 | `63ab223` | moduli e asset nuovi, non ancora collegati (7 librerie, 3 componenti, 16 immagini, dati, 2 test) |
| PR #5 parte 2 | `8d4e3a9` | collegamento alle pagine: App, dock, Globo 3D, satellite, market, Km0, Track&Trick, MeteoMapView riconciliato |
| lavoro esercente | `dacafff` | registrazione gratuita, QR deterministico, pagina pubblica, marchio di versione |

### Conflitto `MeteoMapView.jsx` — come è stato risolto

Base PR #5 (sheet, satellite, selettore paese, `sheetState`) più la barra di
PR #4 innestata sopra: `btn-meteo-toggle-controls`, conteggio `N strati attivi`,
pulsante che chiude i controlli, striscia compatta con Radar / Neve / PIN /
Effetti quando è chiusa, etichette leggibili su ogni strato.
Nessuna funzione di PR #5 è stata rimossa.

### Due difetti trovati e corretti durante la verifica

| Difetto | Effetto | Correzione |
|---|---|---|
| `src/App.jsx` usava `<Search>` senza importarlo da `lucide-react` (presente già in PR #5) | l'app andava in errore al primo render: schermata "Recupero Sessione — Search is not defined" | aggiunto `Search` all'import |
| deep link `/?negozio=<id>` puntava alla pagina 1 | la scheda commerciante vive nella pagina Vetrina PIN (indice 3) e non veniva montata: dal QR non si apriva nulla | il deep link segna visitata la pagina 3 e vi si sposta |

### Verifiche eseguite sul ramo `consolidato`

| Controllo | Esito |
|---|---|
| `npx tsc --noEmit` | 0 errori |
| `npx vitest run` | 71 file, 621 test passati |
| `npm run build` | ok |
| `node scripts/verifica-integrita.mjs` | archivio allineato al manifest |
| `node scripts/verifica-regole.mjs` | regole e pipeline integre |
| `node scripts/verifica-segreti.mjs` | nessun segreto |
| avvio app in browser (build reale + worker locale) | schermata principale, banner H2W/Pi Ads, tutor |
| `/?negozio=biz-milano-1` | scheda "Tech & Green Circular Lab" con QR, Scarica QR, Stampa, Copia link, "Paga 0.5 π in Negozio" |
| `GET /negozio/<id>` | 200, pagina pubblica |
| `GET /api/shop/public/<id>/qr.svg` | 200, QR decodificato = `http://localhost:8099/negozio/<id>` |
| `GET /api/version` | commit, ramo e ora di build |

### Cosa resta da fare, e richiede te

1. Rivedere il diff dei due commit di PR #5 sul ramo `consolidato`.
2. Decidere se `consolidato` diventa `main` (fast-forward locale) e solo dopo
   autorizzare push e deploy.
3. Caricare `FIREBASE_SERVICE_ACCOUNT_JSON` e `APP_URL` nell'ambiente di produzione.

---

## 8. Revisione finale del ramo `consolidato` (23 dicembre 2026)

Revisione eseguita su `consolidato` = `e58f664`. Nessun push, nessun merge
remoto, nessun deploy.

### 8.1 Cosa è stato trovato e corretto

La prima integrazione aveva un difetto di metodo: copiando i file di PR #5 uno
per uno, tre file che PR #5 **non aveva mai toccato** sono tornati alla versione
di `main`, cancellando contributi di PR #4.

| File | Cosa era sparito | Stato |
|---|---|---|
| `src/components/have2want/Urbano3D.jsx` | voce guida localizzata: `buildNextTurnBanner(route, lat, lng, language)`, `buildLocalizedInstruction`, `resolveGuidanceLanguage` | ripristinato, ora identico a PR #4 |
| `src/lib/routingService.ts` | `RouteStep.exitNumber` e la mappatura OSRM (`maneuver.exit`) usata dalla voce guida per le rotatorie | ripristinato, ora identico a PR #4 |
| `tests/meteo_navigazione.test.ts` | test di PR #4 su griglia neve e `getSnowGridSnapshots` | uniti ai test di PR #5 |

Commit di correzione: `e58f664`.

### 8.2 Copertura dei rami, misurata sul file

| Ramo | File | Esito |
|---|---|---|
| PR #4 | 8 | 4 identici, 4 estesi (MeteoMapView riconciliato, weatherService sovrainsieme, test uniti) — nessuna perdita |
| PR #5 | 108 | 97 identici, 11 diversi e tutti giustificati: `App.jsx` (import `Search`), `InvertedTPages.tsx` (tipo prop esercente), `MapView3DContainer.jsx` (deep link + handler esercente), `MeteoMapView.jsx` (barra PR #4), `MANIFEST`, più i rispettivi specchi d'archivio e il test meteo |
| `main` | — | nessun file di `main` sparito dal ramo |

Suddivisione di PR #5: parte 1 = 45 file, nessuna pagina esistente toccata,
verde da sola in worktree isolato (tsc 0 errori, 62 file di test); parte 2 =
69 file; insieme coprono 108/108 file di PR #5, senza sovrapposizioni.

### 8.3 Rischio aperto, sul host scelto (Cloudflare Workers)

PR #5 sposta il meteo su due proxy MET Norway che esistono **solo** in
`server.ts` (Node):

- `GET /api/weather/metno`
- `GET /api/weather/metno-ocean`

Sul Worker quelle rotte rispondono **404** (verificato sul worker locale:
`status=404`, JSON). Conseguenza: su Workers `getRealtimeWeather` restituisce
`null` e la griglia neve `[]`, quindi il meteo si presenta vuoto. Non è una
perdita introdotta dal consolidamento: è una lacuna di PR #5, ma diventa un
problema reale perché l'host definitivo è Workers (PR #4 su Workers funzionava,
perché leggeva Open-Meteo direttamente).

Due strade, entrambe da autorizzare:

1. Portare le due rotte da `server.ts` a `worker.ts` (circa 80 righe, stessa
   logica di cache, nessuna dipendenza nuova). Preferibile: un solo host.
2. Tenere il Worker come frontend e inoltrare `/api/weather/*` al server Node.
   Più pezzi da mantenere accesi.

### 8.4 Comando per il fast-forward locale (non eseguito)

```
git checkout main
git merge --ff-only consolidato
```

`main` (`2af6c93`) è antenato di `consolidato`: il fast-forward è possibile e non
crea commit di merge. In alternativa, senza spostarsi di ramo:

```
git branch -f main consolidato
```
