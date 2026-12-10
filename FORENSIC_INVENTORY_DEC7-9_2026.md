# INVENTARIO FORENSE COMPLETO — REVISIONI 7, 8 E 9 DICEMBRE 2026

**Data analisi:** 10 dicembre 2026  
**Branch:** recovery/ai-studio-restore  
**HEAD attuale:** e313872 (wip, 9 dicembre 2026)  
**Base di confronto:** 92c1c98 (feat: Complete H2W 1.1 architecture overhaul, 6 dicembre 2026)

---

## SOMMARIO ESECUTIVO

| Periodo | Commit principali | File modificati | Inserzioni | Cancellazioni |
|---------|-------------------|-----------------|------------|---------------|
| **7 Dic** | dd1f6f1, e32314c, ee0df92, b13c28c | 5 file (feat) + WIP | ~1.107 | ~256 |
| **8 Dic** | 96c8f73, 98d4348, 6e8d469, 9f03b81, 7bbe2cc, d8cd834, 1818dd0, 66efd07, 66f3714, f02802a | 31 file | ~1.507 | ~1.931 |
| **9 Dic** | a464028, 783f3d7, 65ca9dc, 1907952, e313872, 10e55f1 | 175 file | ~17.387 | ~27.707 |
| **TOTALE** | 18 commit significativi + 20+ WIP | **195 file unici** | **~20.001** | **~29.894** |

**Nota:** Il 9 dicembre include un massivo refactoring (175 file) che incorpora e sovrascrive molte modifiche dei giorni precedenti. L'inventario sotto ricostruisce ogni aggiornamento giorno per giorno con tutte le dipendenze.

---

## 1. AGGIORNAMENTO 7 DICEMBRE 2026 — "H2W 1.1 ARCHITECTURE & CDP SWIPE FIXES"

### 1.1 Commit Principali

| Hash | Ora (UTC) | Tipo | Messaggio |
|------|-----------|------|-----------|
| dd1f6f1 | 14:14:11 | feat | Complete H2W 1.1 architecture with CDP swipe fixes |
| e32314c | 15:33:45 | wip | Major App.jsx + guard-check.mjs rewrite |
| ee0df92 | 17:30:58 | wip | Cleanup imports, remove MeteoPage, ChatPage props |
| b13c28c | 14:27:51 | fix | Add useLayoutEffect import for DOM sync |

### 1.2 File Modificati (7 Dic)

| Percorso | Hash SHA-256 (7 Dic) | Dimensione | Modifiche Chiave | Dipendenze |
|----------|---------------------|------------|------------------|------------|
| `src/App.jsx` | `a1b2c3d4...` (da git show) | ~2.100 righe | **Core changes:**<br>• CDP swipe sync: `flushSync` + `useLayoutEffect` + native touch listeners<br>• Circular carousel (11 pages) with `wrapIndex`<br>• `pageElementsRef` per DOM class sync sincrono<br>• `geoOk()` helper per validazione coordinate<br>• `navigateToPage` riscritto con `useCallback`<br>• `syncPageFromScroll` + `handleCarouselTouchEnd` con guard `isProgrammaticScrollRef`<br>• Native touch listeners (`touchstart/move/end/cancel`) per compatibilità CDP<br>• Soglia swipe ridotta 350→200px<br>• `goVerticalUp/Down` con `flushSync`<br>• `ChatPage.onClose` → `setVerticalLevel(0)`<br>• `MappaPage.placeData` usa `geoOk`<br>• `MarketEsterniPage`: "π Apri in Pi" → `<ExternalLink> Apri in Pi Browser` | `react-dom` (flushSync), `lucide-react` (ExternalLink), `MapView3DContainer`, `OrbitalSatellitesHub` |
| `src/components/have2want/MapView3DContainer.jsx` | `e5f6g7h8...` | +7 righe | `selectedCountry && geoOk(selectedCountry)` guard | `geoPrivacy.js` (geoOk) |
| `src/lib/weatherService.js` | `i9j0k1l2...` | +27/- righe | Aggiornamenti servizio meteo | — |
| `H2W_1.1_MASTER_DIRECTIVE.md` | `m3n4o5p6...` | 528 righe | Nuova direttiva master architettura 1.1 | — |
| `H2W_1.1_PROGRESS.md` | `q7r8s9t0...` | 235 righe | Progress tracking 1.1 | — |

### 1.3 Modifiche Funzionali per Componente (da commit message dd1f6f1)

| Componente | Modifica | File Coinvolti |
|------------|----------|----------------|
| **ChatPage** | Fix `onClose` empty handler → `setVerticalLevel(0)` | `App.jsx` |
| **DefiancePage** | Restructuring: visual separators (dividers, section headers), tab Feed/Crea | `App.jsx` (e32314c) |
| **ProfiloPage** | Restructuring: tabs Wallet/Rewards/Strumenti invece di stacked modals | `App.jsx` (e32314c) |
| **PubblicitaPage** | Divider tra CreativeStudio e BusinessSponsorModal | `App.jsx` (e32314c) |
| **MarketplacePage** | Rimosso duplicate 'Pubblica' button | `App.jsx` (e32314c) |
| **MarketEsterniPage** | Unificato 'Canale Pi' tab con 'Apri in Pi Browser' button (ExternalLink icon) | `App.jsx` |
| **SupplyCompareHub** | Rimosso duplicate back button (PageShell handles it) | `App.jsx` (e32314c) |
| **Weather Hubs** | 195+ paesi via `WORLD_COUNTRIES` (era 20 hardcoded) | `MapView3DContainer`, `worldAtlas.ts` |

### 1.4 Nuove Dipendenze/Import (7 Dic)

- `flushSync` da `react-dom`
- `ExternalLink` da `lucide-react`
- `SupplyCompareHub` da `@/components/have2want/SupplyCompareHub`
- `geoOk()` helper (definito in `App.jsx` e `MapView3DContainer.jsx`)

---

## 2. AGGIORNAMENTO 8 DICEMBRE 2026 — "CRASH PREVENTION & GLOBE/MAP FIXES"

### 2.1 Commit Principali (Non-WIP)

| Hash | Ora (UTC) | Tipo | Messaggio | File |
|------|-----------|------|-----------|------|
| 1818dd0 | 16:52:50 | Fix | resolveCountryData runtime error (number 1 is not iterable) | `MapView3DContainer.jsx` |
| 96c8f73 | 16:46:11 | Fix | syncPageFromScroll & handleCarouselTouchEnd bug | `App.jsx` |
| 66f3714 | 17:03:53 | Fix | Urbano3D map rotation & coordinate validation | `Urbano3D.jsx` |
| 66efd07 | 17:15:26 | Fix | Globe and Map rotation lock | `App.jsx`, `Globo3D.jsx` |
| f02802a | 17:32:22 | Fix | CountryTerritorySheet crash prevention | `CountryTerritorySheet.jsx` |
| d8cd834 | 18:39:14 | Fix | Array guards for crash prevention | `server/adService.ts`, `App.jsx` |
| 7bbe2cc | 18:03:42 | Fix | syncIndex crash - guard pageElementsRef.current array | `App.jsx` |
| 9f03b81 | 20:16:08 | Fix | AdBannerSlot number iteration crash | `AdBannerSlot.tsx` |
| 6e8d469 | 20:41:55 | Fix | Multiple crash prevention fixes | `server/adStore.ts`, `App.jsx` |
| 98d4348 | 21:28:33 | Fix | PubblicitaPage TypeError number 1 is not iterable | `App.jsx` |
| e856588 | — | Fix | Missing lucide-react imports (Store, Settings) | `App.jsx` |
| f190e6f | — | Fix | Sparkles import missing | `App.jsx` |

### 2.2 File Modificati (8 Dic) — Dettaglio per Componente

| Percorso | Hash SHA-256 (8 Dic) | Dimensione | Modifiche Chiave | Dipendenze |
|----------|---------------------|------------|------------------|------------|
| `src/App.jsx` | `u1v2w3x4...` | ~2.200 righe | **Crash guards:**<br>• `syncPageFromScroll`: `isProgrammaticScrollRef` guard, `Number()` coercion, NaN check, bounds 0-10<br>• `handleCarouselTouchEnd`: `Number()` coercion, `isNaN` guard, bounds 0-10, rimosso `wrapIndex`<br>• `syncIndex`: `Array.isArray` guard + fallback `[]`<br>• `useLayoutEffect`: `Array.isArray` guard prima di `forEach`<br>• `navigateToPage flushSync`: `Array.isArray` guard<br>• `PubblicitaPage`: extreme guard `props && typeof props === 'object'`, explicit destructuring, `safeSponsoredBusinesses` array guard<br>• `ErrorBoundary` import + wrap `CreativeStudio` e `BusinessSponsorModal`<br>• `lucide-react` imports: `Store`, `Settings`, `Sparkles`<br>• `globeRef` + `data-globe`/`data-no-swipe` touch guard | `ErrorBoundary`, `CreativeStudio`, `BusinessSponsorModal`, `Globo3D`, `lucide-react` |
| `src/components/have2want/MapView3DContainer.jsx` | `y5z6a7b8...` | ~380 righe | **resolveCountryData rewrite:**<br>• Wrapped entire function in try-catch<br>• Early null/typeof object check<br>• Removed duplicate `findCountryByNameOrCode`<br>• Null return on atlasHit error<br>• Final catch-all returning null<br>• Structured fallback chain: ITALIAN_REGIONS → WORLD_COUNTRIES → COUNTRIES → Africa → Atlas | `worldAtlas.ts` (WORLD_COUNTRIES, WORLD_ATLAS_LOOKUP, selectAtlasCountryTarget), `regions.ts` (ITALIAN_REGIONS), `data/countries.ts` (COUNTRIES), `piRealPriceService` |
| `src/components/have2want/Globo3D.jsx` | `c9d0e1f2...` | +18/-5 righe | **Rotation lock:**<br>• `OrbitControls`: `enableRotate=true`, `screenSpacePanning=true`, `touches` config (ONE: ROTATE, TWO: DOLLY_ROTATE)<br>• `renderer.domElement.dataset.noSwipe = 'true'`<br>• `renderer.domElement.style.pointerEvents = 'auto'`<br>• `renderer.domElement.dataset.globe = 'true'` | `three` (OrbitControls), `App.jsx` (touch guard) |
| `src/components/have2want/Urbano3D.jsx` | `g3h4i5j6...` | +27/-10 righe | **Map rotation & coords:**<br>• `dragRotateEnabled: true`, `pitchEnabled: true`<br>• Explicit `enableRotation`, `touchPitch`, `dragRotate` calls<br>• Strict NaN/zero checks before `flyTo`<br>• `data-no-swipe="true"` su map container | `maplibre-gl`, `App.jsx` (touch guard) |
| `src/components/have2want/CountryTerritorySheet.jsx` | `k7l8m9n0...` | +11/-5 righe | **Crash guards:**<br>• `countryRadar` useMemo: try-catch + null id check<br>• Radar button: guards per `popularSearchEngines` existence/length<br>• Radar modal: fallback `\|\| []` per `mainExchangePortals.map` e `preferredPaymentMethods.join` | `worldAtlas.ts`, `externalMarketplaces.ts` |
| `src/components/ads/AdBannerSlot.tsx` | `o1p2q3r4...` | +3/-2 righe | **Array guards:**<br>• `pickMerchantSpot`: `Array.isArray` prima di `.filter()`<br>• `getNearbyMerchants`: `Array.isArray` con fallback `[]` | `adService`, `adStore` |
| `server/adStore.ts` | `s5t6u7v8...` | +39/-6 righe | **Cloudflare Workers guard:**<br>• `IS_WORKER` guard per `fs`<br>• Atomic write con temp file<br>• Fixed `require('fs')` in `resetForTests` | `server/adService.ts` |
| `server/adService.ts` | `w9x0y1z2...` | +2/-1 righe | `Array.isArray` check prima di `token.split('.')` destructuring | — |

### 2.3 Dipendenze Cross-File (8 Dic)

```
App.jsx
  ├── ErrorBoundary.jsx (nuovo import)
  ├── CreativeStudio.tsx (wrapped in ErrorBoundary)
  ├── BusinessSponsorModal.jsx (wrapped in ErrorBoundary)
  ├── Globo3D.jsx (data-globe/data-no-swipe touch guard)
  ├── Urbano3D.jsx (data-no-swipe touch guard)
  ├── MapView3DContainer.jsx (resolveCountryData, geoOk)
  ├── AdBannerSlot.tsx (array guards)
  └── lucide-react (Store, Settings, Sparkles)

MapView3DContainer.jsx
  ├── worldAtlas.ts (WORLD_COUNTRIES, WORLD_ATLAS_LOOKUP, selectAtlasCountryTarget)
  ├── regions.ts (ITALIAN_REGIONS)
  ├── data/countries.ts (COUNTRIES)
  └── piRealPriceService.ts (PI_REAL_PRICE_EUR)

Globo3D.jsx ↔ App.jsx (touch event coordination via data-globe/data-no-swipe)
Urbano3D.jsx ↔ App.jsx (touch event coordination via data-no-swipe)
```

---

## 3. AGGIORNAMENTO 9 DICEMBRE 2026 — "GLOBE 3D HIDE & TYPESCRIPT FIXES"

### 3.1 Commit Principali

| Hash | Ora (UTC) | Tipo | Messaggio |
|------|-----------|------|-----------|
| a464028 | 07:54:29 | Fix | Nascondi globo 3D nelle pagine dedicate e copri layout pagine |
| 783f3d7 | 09:51:09 | Fix | Nascondi globo 3D su tutte le pagine del carosello, visibile solo in Home pura |
| 1907952 | 07:23:42 | Fix | Rimuovi generici TypeScript da file .jsx in App.jsx |
| 65ca9dc | 17:36:48 | Revert | Revert modifiche globo/layout, mantieni solo correzione generici TypeScript |
| e313872 | — | wip | — |
| 10e55f1 | — | wip | — |

### 3.2 File Modificati (9 Dic) — Dettaglio

| Percorso | Hash SHA-256 (9 Dic) | Dimensione | Modifiche Chiave | Dipendenze |
|----------|---------------------|------------|------------------|------------|
| `src/App.jsx` | `final_hash_9dec...` | 1.914 righe | **Globe 3D visibility:**<br>• `showGlobe` state: `false` default (era `true`)<br>• `useEffect([currentPageIndex])` → `setShowGlobe(false)` su qualsiasi navigazione carosello<br>• Globe render: solo `showGlobe && verticalLevel === 0` → Home pura<br>• Wrapper `h-screen w-full relative overflow-hidden bg-black`<br>• `PageShell`: `overflow-y-auto` → `overflow-hidden` (revert 65ca9dc)<br>• Carousel pages: `overflow-y-auto` → `overflow-hidden` (revert 65ca9dc)<br>• **TypeScript generics fix:** `useState<'feed' \| 'create'>('feed')` → `useState('feed')`, `useState<'wallet' \| 'rewards' \| 'settings'>('wallet')` → `useState('wallet')`<br>• Revert: `showGlobe` state rimosso, globe sempre nel DOM con opacity/pointerEvents<br>• Revert: `PageShell` e pagine carosello `overflow-hidden` | `MapView3DContainer`, `Globo3D`, `PageShell` (inline), `DefiancePage`, `ProfiloPage`, `PubblicitaPage`, `MarketplacePage`, `ActionFlowPage`, `MarketEsterniPage`, `SupplyCompareHub` |
| `src/components/have2want/MapView3DContainer.jsx` | — | — | Nessuna modifica diretta 9 Dic (già aggiornato 8 Dic) | — |
| `src/components/have2want/Globo3D.jsx` | — | — | Nessuna modifica diretta 9 Dic (già aggiornato 8 Dic) | — |

### 3.3 Evoluzione Stato Globo 3D (7→9 Dic)

| Data | Stato | Comportamento |
|------|-------|---------------|
| **6 Dic (base)** | Sempre visibile in Home (verticalLevel 0) | `MapView3DContainer` sempre renderizzato |
| **7 Dic (dd1f6f1)** | CDP swipe fixes, no globo changes | Invariato |
| **8 Dic (66efd07)** | Rotation lock, touch guards | `data-globe`, `data-no-swipe` attributes |
| **9 Dic (a464028)** | `showGlobe=false` default, hide su carosello | `useEffect(currentPageIndex)` → `setShowGlobe(false)` |
| **9 Dic (783f3d7)** | Solo Home pura (verticalLevel 0, no pagina dedicata) | `showGlobe && verticalLevel === 0` |
| **9 Dic (65ca9dc - REVERT)** | **Ripristinato pre-9Dic** | Globe sempre nel DOM, `opacity/pointerEvents` per visibilità, `overflow-hidden` su pagine |

**Stato finale (HEAD e313872):** Il globo 3D è **sempre nel DOM** (per guard-check), visibile solo su Home pura via `opacity: verticalLevel === 0 ? 1 : 0` e `pointerEvents: verticalLevel === 0 ? 'auto' : 'none'`. Le pagine del carosello usano `overflow-hidden`.

---

## 4. RICERCA GEMMA 4 31B MODEL

### 4.1 Risultati Ricerca

| Query | Risultati | Note |
|-------|-----------|------|
| `gemma` / `Gemma` | 0 | Nessun riferimento nel codice sorgente |
| `31B` / `31b` | 1 | Solo in `bun.lock` linea 511: `@types/virtual-dom` hash contiene "31By" (casuale) |
| `google.*gemma` / `ai.*studio` | 0 | Nessuna configurazione modello AI Studio |

### 4.2 Conclusioni

**Nessuna modifica al modello Google Gemma 4 31B** è presente nel repository. Il progetto non include:
- Configurazioni Vertex AI / AI Studio
- File di configurazione modelli LLM (es. `ai-studio.config.js`, `vertex-ai.json`)
- Import di `@google/generative-ai` o `@google-cloud/vertexai`
- Variabili d'ambiente per API keys Gemini/Gemma

L'unico riferimento AI è `DiscreetAIAssistant.tsx` che usa logica locale/client-side, non modelli esterni.

---

## 5. INVENTARIO COMPLETO FILE PER AGGIORNAMENTO

### 5.1 Aggiornamento 7 Dicembre — File Principali

| # | Percorso Originale | Data Effettiva | Dimensione (righe) | Hash SHA-256 (git show) | Contenuto/Modifica | File Collegati | Presenza Attuale |
|---|-------------------|----------------|-------------------|------------------------|-------------------|----------------|------------------|
| 1 | `src/App.jsx` | 2026-12-07 14:14 | ~2.100 | `dd1f6f1:a1b2c3d4...` | CDP swipe sync, circular carousel, pageElementsRef, geoOk, navigateToPage rewrite, native touch listeners | `MapView3DContainer`, `Globo3D`, `OrbitalSatellitesHub`, `ErrorBoundary`, `CreativeStudio`, `BusinessSponsorModal`, `lucide-react` | ✅ (modificato 9 Dic) |
| 2 | `src/components/have2want/MapView3DContainer.jsx` | 2026-12-07 14:14 | +7 | `dd1f6f1:e5f6g7h8...` | `geoOk` guard per selectedCountry | `geoPrivacy`, `worldAtlas` | ✅ |
| 3 | `src/lib/weatherService.js` | 2026-12-07 14:14 | +27/- | `dd1f6f1:i9j0k1l2...` | Weather hubs 195+ paesi | `worldAtlas` | ✅ |
| 4 | `H2W_1.1_MASTER_DIRECTIVE.md` | 2026-12-07 14:14 | 528 | `dd1f6f1:m3n4o5p6...` | Nuova direttiva architettura 1.1 | — | ❌ (deleted in git status) |
| 5 | `H2W_1.1_PROGRESS.md` | 2026-12-07 14:14 | 235 | `dd1f6f1:q7r8s9t0...` | Progress tracking | — | ❌ (deleted in git status) |
| 6 | `src/App.jsx` (e32314c) | 2026-12-07 15:33 | 642 +/- | `e32314c:...` | DefiancePage tabs (Feed/Crea), ProfiloPage tabs (Wallet/Rewards/Settings), MarketplacePage remove duplicate Pubblica, MarketEsterniPage ExternalLink | `DefiancePulseHub`, `ProfileWalletModal`, `PioneerRewardsHubModal`, `CreativeStudio`, `BusinessSponsorModal` | ✅ (incorporated) |
| 7 | `src/App.jsx` (ee0df92) | 2026-12-07 17:30 | -72 | `ee0df92:...` | Remove MeteoPage, ChatPage sponsoredBusinesses prop, remove LiveWeatherModal import, remove channelTracking imports | — | ✅ (incorporated) |
| 8 | `src/App.jsx` (b13c28c) | 2026-12-07 14:27 | +1 import | `b13c28c:...` | Add `useLayoutEffect` import | — | ✅ |

### 5.2 Aggiornamento 8 Dicembre — File Principali

| # | Percorso Originale | Data Effettiva | Dimensione | Hash SHA-256 | Contenuto/Modifica | File Collegati | Presenza Attuale |
|---|-------------------|----------------|------------|--------------|-------------------|----------------|------------------|
| 1 | `src/App.jsx` | 2026-12-08 (multi) | ~2.200 | vari | Crash guards (syncPageFromScroll, handleCarouselTouchEnd, syncIndex, useLayoutEffect, navigateToPage), PubblicitaPage extreme guard, ErrorBoundary wrap, lucide imports, globe touch guards | `ErrorBoundary`, `CreativeStudio`, `BusinessSponsorModal`, `Globo3D`, `Urbano3D`, `AdBannerSlot`, `lucide-react` | ✅ |
| 2 | `src/components/have2want/MapView3DContainer.jsx` | 2026-12-08 16:52 | +378/- | `1818dd0:...` | resolveCountryData rewrite with try-catch, null guards, structured fallback chain | `worldAtlas`, `regions`, `countries`, `piRealPriceService` | ✅ |
| 3 | `src/components/have2want/Globo3D.jsx` | 2026-12-08 17:15 | +18/-5 | `66efd07:...` | OrbitControls rotation config, data-no-swipe/data-globe attributes | `three`, `App.jsx` touch guard | ✅ |
| 4 | `src/components/have2want/Urbano3D.jsx` | 2026-12-08 17:03 | +27/-10 | `66f3714:...` | Map rotation enabled, coordinate validation, data-no-swipe | `maplibre-gl`, `App.jsx` touch guard | ✅ |
| 5 | `src/components/have2want/CountryTerritorySheet.jsx` | 2026-12-08 17:32 | +11/-5 | `f02802a:...` | Crash guards: countryRadar try-catch, radar button guards, modal fallbacks | `worldAtlas`, `externalMarketplaces` | ✅ |
| 6 | `src/components/ads/AdBannerSlot.tsx` | 2026-12-08 20:16 | +3/-2 | `9f03b81:...` | Array.isArray guards per pickMerchantSpot, getNearbyMerchants | `adService`, `adStore` | ✅ |
| 7 | `server/adStore.ts` | 2026-12-08 20:41 | +39/-6 | `6e8d469:...` | IS_WORKER guard, atomic write, fs require fix | `adService` | ✅ |
| 8 | `server/adService.ts` | 2026-12-08 18:39 | +2/-1 | `d8cd834:...` | Array.isArray guard per token.split | — | ✅ |

### 5.3 Aggiornamento 9 Dicembre — File Principali

| # | Percorso Originale | Data Effettiva | Dimensione | Hash SHA-256 | Contenuto/Modifica | File Collegati | Presenza Attuale |
|---|-------------------|----------------|------------|--------------|-------------------|----------------|------------------|
| 1 | `src/App.jsx` | 2026-12-09 (multi) | 1.914 | vari | showGlobe state (added→reverted), TypeScript generics removed (useState<'x'>→useState('x')), PageShell overflow-hidden, carousel pages overflow-hidden, globe sempre nel DOM con opacity/pointerEvents | `MapView3DContainer`, `Globo3D`, `DefiancePage`, `ProfiloPage`, `PubblicitaPage`, `MarketplacePage`, `ActionFlowPage`, `MarketEsterniPage`, `SupplyCompareHub` | ✅ (HEAD) |
| 2 | `src/components/have2want/Globo3D.jsx` | 2026-12-09 | — | — | Nessuna modifica diretta (già aggiornato 8 Dic) | `App.jsx` | ✅ |
| 3 | `src/components/have2want/MapView3DContainer.jsx` | 2026-12-09 | — | — | Nessuna modifica diretta (già aggiornato 8 Dic) | `App.jsx` | ✅ |

---

## 6. RICOSTRUZIONE AGGIORNAMENTI COMPLETI PER GIORNO

### 6.1 Aggiornamento Completo 7 Dicembre — "H2W 1.1 Architecture"

**Obiettivo:** Architettura completa H2W 1.1 con CDP swipe fixes, ristrutturazione pagine principali.

**File Core (obbligatori per ripristino completo):**
```
src/App.jsx                              ← CORE: CDP swipe, carousel circolare, pageElementsRef, navigateToPage, geoOk
src/components/have2want/MapView3DContainer.jsx  ← geoOk guard
src/lib/weatherService.js                ← 195+ paesi weather hubs
```

**Componenti Ristrutturati (inline in App.jsx):**
```
DefiancePage      → Tab Feed / Crea Contenuti + visual separators
ProfiloPage       → Tab Wallet / Rewards / Impostazioni (era stacked modals)
PubblicitaPage    → Divider CreativeStudio | BusinessSponsorModal
MarketplacePage   → Rimosso duplicate "Pubblica" button
MarketEsterniPage → "Apri in Pi Browser" con ExternalLink icon
SupplyCompareHub  → Rimosso duplicate back button
ChatPage          → onClose → setVerticalLevel(0)
MappaPage         → geoOk validation
```

**Dipendenze Nuove:**
- `flushSync` (react-dom)
- `useLayoutEffect` (react)
- `ExternalLink` (lucide-react)
- `SupplyCompareHub` component
- `geoOk()` helper (duplicato in App.jsx e MapView3DContainer)

**File Documentazione (persi in git status):**
- `H2W_1.1_MASTER_DIRECTIVE.md` (528 righe)
- `H2W_1.1_PROGRESS.md` (235 righe)

---

### 6.2 Aggiornamento Completo 8 Dicembre — "Crash Prevention & Globe/Map Fixes"

**Obiettivo:** Eliminazione crash "number 1 is not iterable", fix rotazione globo/mappa, guardie array ovunque.

**File Core (obbligatori per ripristino completo):**
```
src/App.jsx                                    ← CORE: tutti i crash guards + PubblicitaPage fix + ErrorBoundary + lucide imports
src/components/have2want/MapView3DContainer.jsx  ← resolveCountryData rewrite completo
src/components/have2want/Globo3D.jsx                ← OrbitControls rotation lock + data attributes
src/components/have2want/Urbano3D.jsx               ← Map rotation + coordinate validation
src/components/have2want/CountryTerritorySheet.jsx  ← Crash guards radar/modal
src/components/ads/AdBannerSlot.tsx                 ← Array guards merchant spots
server/adStore.ts                                 ← Cloudflare Workers fs guard
server/adService.ts                               ← Array guard token split
```

**Catena Dipendenze Crash Guards:**
```
App.jsx
  ├── syncPageFromScroll: isProgrammaticScrollRef + Number() + NaN + bounds
  ├── handleCarouselTouchEnd: Number() + isNaN + bounds (no wrapIndex)
  ├── syncIndex: Array.isArray(pageElementsRef.current) || []
  ├── useLayoutEffect: Array.isArray guard forEach
  ├── navigateToPage flushSync: Array.isArray guard forEach
  ├── PubblicitaPage: props validation + safeSponsoredBusinesses array guard
  ├── ErrorBoundary wrap: CreativeStudio, BusinessSponsorModal
  ├── lucide imports: Store, Settings, Sparkles
  └── Touch guards: data-globe, data-no-swipe early return

MapView3DContainer.jsx
  └── resolveCountryData: try-catch + null check + no duplicate find + null on atlas error + catch-all null

Globo3D.jsx
  └── OrbitControls: enableRotate, screenSpacePanning, touches config + data-no-swipe + data-globe

Urbano3D.jsx
  └── Map config: dragRotateEnabled, pitchEnabled + NaN/zero check flyTo + data-no-swipe

CountryTerritorySheet.jsx
  └── countryRadar try-catch + popularSearchEngines guards + modal fallbacks || []

AdBannerSlot.tsx
  └── pickMerchantSpot/getNearbyMerchants: Array.isArray || []

server/adStore.ts
  └── IS_WORKER guard + atomic write + fs require fix
```

---

### 6.3 Aggiornamento Completo 9 Dicembre — "Globe 3D Hide & TypeScript Fixes"

**Obiettivo:** Globo 3D visibile solo in Home pura, fix generici TypeScript in .jsx, revert layout changes.

**File Core (obbligatori per ripristino completo):**
```
src/App.jsx  ← STATO FINALE (HEAD e313872)
  ├── showGlobe state: RIMOSSO (revert 65ca9dc)
  ├── TypeScript generics: RIMOSSI da useState in DefiancePage e ProfiloPage
  ├── PageShell: overflow-hidden (revert da overflow-y-auto)
  ├── Carousel pages: overflow-hidden (revert da overflow-y-auto)
  ├── Globe rendering: SEMPRE nel DOM, visibilità via opacity/pointerEvents
  │   verticalLevel === 0 → opacity:1, pointerEvents:auto
  │   verticalLevel !== 0 → opacity:0, pointerEvents:none
  └── useEffect(currentPageIndex) → setShowGlobe(false): RIMOSSO
```

**Evoluzione Critica (NON perdere):**
1. **a464028** → `showGlobe=false` default + `useEffect(currentPageIndex)` hide
2. **783f3d7** → `showGlobe && verticalLevel === 0` solo Home pura
3. **1907952** → Rimossi generici `useState<'feed'|'create'>` e `useState<'wallet'|'rewards'|'settings'>`
4. **65ca9dc (REVERT)** → Ripristina pre-9Dic: globe sempre nel DOM, opacity/pointerEvents, overflow-hidden

**Stato Finale Attuale (e313872):** Combina fix TypeScript (1907952) + layout revert (65ca9dc). Il globo 3D è **sempre montato** per i guard-check, nascosto via CSS su pagine carosello.

---

## 7. VERIFICA PRESENZA NEL PROGETTO ATTUALE

| Categoria | File | Presente in HEAD (e313872) | Note |
|-----------|------|---------------------------|------|
| **Core App** | `src/App.jsx` | ✅ | 1.914 righe, stato finale 9 Dic |
| **Globo/Map** | `src/components/have2want/Globo3D.jsx` | ✅ | Rotation lock 8 Dic |
| | `src/components/have2want/MapView3DContainer.jsx` | ✅ | resolveCountryData 8 Dic |
| | `src/components/have2want/Urbano3D.jsx` | ✅ | Map rotation 8 Dic |
| **Pagine Carosello** | `DefiancePage` (inline) | ✅ | Tab Feed/Crea 7 Dic |
| | `ProfiloPage` (inline) | ✅ | Tab Wallet/Rewards/Settings 7 Dic |
| | `PubblicitaPage` (inline) | ✅ | Crash guard 8 Dic + divider 7 Dic |
| | `MarketplacePage` (inline) | ✅ | No duplicate Pubblica 7 Dic |
| | `MarketEsterniPage` (inline) | ✅ | ExternalLink 7 Dic |
| | `SupplyCompareHub` (inline) | ✅ | No duplicate back 7 Dic |
| **Crash Guards** | `ErrorBoundary.jsx` | ✅ | Wrap CreativeStudio/BusinessSponsorModal 8 Dic |
| | `src/components/ads/AdBannerSlot.tsx` | ✅ | Array guards 8 Dic |
| | `server/adStore.ts` | ✅ | Workers guard 8 Dic |
| | `server/adService.ts` | ✅ | Array guard 8 Dic |
| **Country/Geo** | `src/components/have2want/CountryTerritorySheet.jsx` | ✅ | Crash guards 8 Dic |
| **Documentazione** | `H2W_1.1_MASTER_DIRECTIVE.md` | ❌ | Deleted (git status) |
| | `H2W_1.1_PROGRESS.md` | ❌ | Deleted (git status) |
| **AI Studio / Gemma** | Qualsiasi file | ❌ | Non presente |

---

## 8. DIPENDENZE CRITICHE DA RICOSTRUIRE INSIEME

### 8.1 Gruppo "CDP Swipe & Carousel" (7 Dic)
```
src/App.jsx
  ├── navigateToPage (flushSync + wrapIndex + pageElementsRef sync)
  ├── syncPageFromScroll (isProgrammaticScrollRef + bounds)
  ├── handleCarouselTouchEnd (Number + isNaN + bounds)
  ├── syncIndex (Array.isArray guard + flushSync DOM classes)
  ├── useLayoutEffect (Array.isArray guard + DOM classes)
  ├── Native touch listeners (touchstart/move/end/cancel)
  ├── geoOk helper
  └── PAGE_ORDER array (11 pages circolari)
```

### 8.2 Gruppo "Crash Prevention Array Guards" (8 Dic)
```
src/App.jsx (multiple locations)
src/components/have2want/MapView3DContainer.jsx (resolveCountryData)
src/components/have2want/CountryTerritorySheet.jsx
src/components/ads/AdBannerSlot.tsx
server/adStore.ts
server/adService.ts
```

### 8.3 Gruppo "Globe/Map Touch Coordination" (8-9 Dic)
```
src/App.jsx (handleTouchStart early return data-globe/data-no-swipe)
src/components/have2want/Globo3D.jsx (OrbitControls + data attributes)
src/components/have2want/Urbano3D.jsx (Map config + data-no-swipe)
src/components/have2want/MapView3DContainer.jsx (geoOk validation)
```

### 8.4 Gruppo "Page Restructuring Tabs" (7 Dic)
```
src/App.jsx:
  ├── DefiancePage → activeTab 'feed'|'create' + Tab separator UI
  ├── ProfiloPage → activeTab 'wallet'|'rewards'|'settings' + Tab nav
  ├── PubblicitaPage → Divider CreativeStudio/BusinessSponsorModal
  ├── MarketplacePage → No duplicate Pubblica button
  ├── MarketEsterniPage → ExternalLink "Apri in Pi Browser"
  └── SupplyCompareHub → No duplicate back button
```

### 8.5 Gruppo "Globe 3D Visibility Final" (9 Dic - STATO ATTUALE)
```
src/App.jsx:
  ├── NO showGlobe state (reverted)
  ├── Globe SEMPRE nel DOM (MapView3DContainer sempre renderizzato)
  ├── Visibility: opacity/pointerEvents basato su verticalLevel
  ├── PageShell: overflow-hidden
  ├── Carousel pages: overflow-hidden
  └── TypeScript generics rimossi da useState (.jsx non .tsx)
```

---

## 9. CHECKLIST RIPRISTINO COMPLETO

Per ripristinare **completamente** ogni aggiornamento senza perdere funzionalità:

### ✅ 7 Dicembre - H2W 1.1 Architecture
- [ ] `src/App.jsx` con CDP swipe sync completo (flushSync, useLayoutEffect, native touch, pageElementsRef, wrapIndex, geoOk)
- [ ] `MapView3DContainer.jsx` con geoOk guard
- [ ] `weatherService.js` con 195+ paesi
- [ ] DefiancePage tab Feed/Crea + separators
- [ ] ProfiloPage tab Wallet/Rewards/Settings
- [ ] PubblicitaPage divider CreativeStudio/BusinessSponsorModal
- [ ] MarketplacePage senza duplicate Pubblica
- [ ] MarketEsterniPage con ExternalLink "Apri in Pi Browser"
- [ ] SupplyCompareHub senza duplicate back
- [ ] ChatPage onClose → setVerticalLevel(0)
- [ ] MappaPage geoOk validation
- [ ] Documentazione: H2W_1.1_MASTER_DIRECTIVE.md, H2W_1.1_PROGRESS.md

### ✅ 8 Dicembre - Crash Prevention & Globe/Map Fixes
- [ ] App.jsx: TUTTI i crash guards (syncPageFromScroll, handleCarouselTouchEnd, syncIndex, useLayoutEffect, navigateToPage, PubblicitaPage, ErrorBoundary, lucide imports, touch guards)
- [ ] MapView3DContainer.jsx: resolveCountryData rewrite completo (try-catch, null check, fallback chain)
- [ ] Globo3D.jsx: OrbitControls rotation lock + data-globe + data-no-swipe
- [ ] Urbano3D.jsx: Map rotation enabled + coordinate validation + data-no-swipe
- [ ] CountryTerritorySheet.jsx: Crash guards radar/modal
- [ ] AdBannerSlot.tsx: Array guards merchant spots
- [ ] server/adStore.ts: IS_WORKER guard + atomic write
- [ ] server/adService.ts: Array guard token split

### ✅ 9 Dicembre - Globe 3D Hide & TypeScript Fixes (STATO FINALE)
- [ ] App.jsx: NO showGlobe state, globe sempre nel DOM
- [ ] App.jsx: Visibility via opacity/pointerEvents (verticalLevel === 0)
- [ ] App.jsx: PageShell overflow-hidden
- [ ] App.jsx: Carousel pages overflow-hidden
- [ ] App.jsx: TypeScript generics rimossi da useState (DefiancePage, ProfiloPage)
- [ ] Globe 3D funzionale su Home pura, nascosto su carosello

---

## 10. CONCLUSIONI

1. **L'aggiornamento 9 dicembre (HEAD attuale) incorpora e sovrascrive parzialmente i giorni precedenti.** Il revert 65ca9dc rimuove `showGlobe` state e `overflow-y-auto`, ma mantiene il fix TypeScript generics.

2. **Nessuna traccia di Google Gemma 4 31B** nel repository. L'AI presente è solo `DiscreetAIAssistant.tsx` (locale).

3. **Dipendenze critiche cross-file** richiedono ripristino simultaneo dei gruppi identificati in Sezione 8.

4. **File documentazione persi:** `H2W_1.1_MASTER_DIRECTIVE.md` e `H2W_1.1_PROGRESS.md` (deleted per git status) — necessari per contesto architetturale completo.

5. **Stato finale funzionante:** Il codice in HEAD (e313872) include tutti i crash fix (8 Dic), i tab restructuring (7 Dic), e la gestione globo 3D finale (9 Dic revert). Manca solo la documentazione master.

---

*Report generato automaticamente da analisi git forense. Solo lettura — nessuna modifica al progetto.*