# HAVE2WANT PLUS — VERIFICA VISUALE E FUNZIONALE REALE (UX)

**Data:** 10 dicembre 2026  
**Base:** `/workspace/app` (branch `recovery/ai-studio-restore`)  
**Modalità:** verifica read-only, nessuna modifica al codice.  
**Nota:** Questo ambiente (cloud sandbox) non dispone di browser automatizzato né tool di screenshot. Le verifiche visive sono analizzate nel codice e marcate come "analizzato nel codice". Le verifiche eseguibili via CLI sono marcate "verificato via CLI".

---

## 1. Grafica e immagini

### Verificato via CLI
- **Immagini in `public/`:** 63 file (texture Terra, cesium, preview app, screenshot aistudio).
- **Immagini referenziate dal codice:** texture globo (`earth_atmos_2048.jpg`, `earth_night.jpg`, `earth_normal_2048.jpg`, `earth_specular_2048.jpg`, `earth_political.svg`, `earth_clouds_1024.png`), tutte presenti in `public/textures/`.
- **Immagini cosmic (escluse):** 14+ JPG con nomi hashati (`sentinel_two_esa_*.jpg`, `realistic_sun_3d_*.jpg`, ecc.) referenziate da `ScientificSatelliteModal`, `RealisticCosmicUniverse`, `TreeOfLifeExplorer`, `PossibilitaPlanet` — **NON presenti** in `public/`. Poiché i componenti cosmic sono stati esclusi per decisione, questi asset non sono necessari. Ma `ScientificSatelliteModal` (copiato, non cablato) li referenzia → se cablato, fallirà.

### Analizzato nel codice
- I componenti usano Tailwind con classi responsive (sm:, md:, lg:, xl:). Le proporzioni delle texture globo sono standard (2048×1024, 1024×512).
- Non sono state trovate immagini placeholder provvisorie nel codice attivo (no `placeholder.png`, no `via.placeholder`).
- Le immagini di preview (`have2want_preview.jpg`, `have2want_real_preview.jpg`) sono presenti.

### Problemi individuati
1. **ScientificSatelliteModal** referenzia 8 asset JPG inesistenti → non cablare senza recuperare gli asset.
2. **RealisticCosmicUniverse** referenzia 6 asset JPG inesistenti → componente escluso, non rilevante.

---

## 2. Globo e satelliti

### Verificato via CLI
- `Globo3D.jsx` è renderizzato da `MapView3DContainer.jsx` (riga 675), che è renderizzato da `InvertedTPages.tsx` (riga 667).
- `focusedSatelliteId` è cablato da InvertedTPages → MapView3DContainer → Globo3D (props righe 623, 695, 979).
- `flyToSatelliteRef` è assegnato (riga 1416) e il useEffect fly-to è stato aggiunto (5 occorrenze).
- `satelliteModularEngine` è importato e usato.
- `OrbitalSatellitesHub` è importato in App.jsx (riga 22).

### Analizzato nel codice
- Il globo usa `three.js` (OrbitControls, SphereGeometry, ShaderMaterial) e `satellite.js`.
- Le animazioni orbitali passano da `satelliteModularEngine` e `satelliteTrackingService`.
- Il fly-to satellitare è implementato ma `focusedSatelliteId` parte da `null` in App.jsx (riga 1626). Il valore reale dipende dal selettore satellitare in InvertedTPages. Se l'utente non seleziona un satellite, il fly-to non si attiva.
- **geoOk helper** aggiunto in App.jsx ma non usato (dead code). Il guard `selectedCountry && geoOk(selectedCountry)` di unified non è stato portato.

### Problemi individuati
1. **Fly-to satellitare non triggerabile dall'utente** — `focusedSatelliteId` è null di default e non c'è un selettore satellitare visibile che lo imposti.
2. **geoOk dead code** — il guard contro Null Island non è applicato in App.jsx.

---

## 3. Pagine e impostazioni

### Verificato via CLI
- 11 pagine nel carosello T inverso (PAGE_ORDER, HOME_INDEX, VERTICAL_LEVELS in `invertedTNavigation`).
- `InvertedTPages.tsx` renderizza: HomeFeedView, ClassicEssentialView, DedicatedCategoryPage, GlobalMarketplaceView, VetrinaKmZero, DefiancePulseHub, CreativeStudio, WorldEmergencyModal, PiChatUnifiedHub, PioneerRewardsHubModal, MapView3DContainer.
- Impostazioni: `LanguageSelectorModal` (copiato, non cablato), `PrivacyGate` (copiato, non cablato), `LegalShieldAndModeration` (copiato, non cablato).

### Analizzato nel codice
- Le impostazioni (lingua, privacy, notifiche) non sono cablate nell'UI principale. I componenti esistono ma non sono renderizzati.
- Le preferenze utente (discreet mode, geoPrivacy) sono gestite via `AuthContext` e `geoPrivacy.js`.
- Il salvataggio persiste via Firebase (firestoreService) e localStorage (h2wContext).

### Problemi individuati
1. **Impostazioni non accessibili** — LanguageSelectorModal, PrivacyGate, LegalShieldAndModeration sono copiati ma non renderizzati.
2. **Profilo/wallet** — ProfileWalletModal copiato ma non cablato.

---

## 4. Utilizzo reale da parte dell'utente

### Analizzato nel codice (non verificato nel browser)
| Percorso | Stato | Note |
|---|---|---|
| Registrazione/accesso | ✅ Cablato | Firebase Auth, PiVerificationModal |
| Navigazione HOME | ✅ Cablato | carosello T inverso, swipe CDP |
| Ricerca prodotti/servizi | ⚠️ Parziale | search bar presente, GlobalSearchBar copiato ma non cablato |
| Pubblicazione annunci | ✅ Cablato | CreateListingModal, upload foto |
| Caricamento foto/video | ✅ Cablato | CreateListingModal, VideoChatModal |
| Visualizzazione pubblicazioni | ✅ Cablato | HomeFeedView, ListingDetailModal |
| Chat e videochat | ✅ Cablato | PiChatUnifiedHub, VideoChatModal, VoiceNoteChat |
| Marketplace e comparatore | ⚠️ Parziale | GlobalMarketplaceView cablato, SupplyCompareHub copiato ma non cablato |
| Pubblicità e promozioni | ✅ Cablato | CreativeStudio, AdRewardHub |
| Profilo, wallet, impostazioni | ⚠️ Parziale | PioneerRewardsHubModal cablato, ProfileWalletModal copiato |
| Emergenze e servizi territoriali | ✅ Cablato | WorldEmergencyModal, mappe |

### Problemi individuati
1. **Comparatore non accessibile** — SupplyCompareHub (comparatore 10 categorie) è copiato ma non renderizzato.
2. **Ricerca avanzata non accessibile** — GlobalSearchBar copiato ma non renderizzato.

---

## 5. Pubblicazioni, foto e video

### Analizzato nel codice
- `CreateListingModal.tsx` gestisce creazione/modifica annunci con upload immagini.
- `ListingDetailModal.tsx` gestisce visualizzazione dettaglio.
- `HomeFeedView.tsx` gestisce il feed.
- `VideoChatModal.tsx` gestisce videochat.
- `VoiceNoteChat.jsx` gestisce note vocali.

### Problemi individuati
1. **Non verificato nel browser** — impossibile confermare anteprime, riproduzione video, tempi di caricamento senza browser.
2. **Upload immagini:** il codice usa `URL.createObjectURL` o Firebase Storage. Verificare che il bucket sia configurato (`.env` / `firebase-applet-config.json`).

---

## 6. Verifica responsive

### Analizzato nel codice
- Tailwind responsive classes presenti (sm:, md:, lg:, xl:).
- `InvertedTPages` gestisce viewport e touch.
- `MapView3DContainer` usa grid responsive.
- `FloatingMenu` (UI) è presente.

### Problemi potenziali (da verificare nel browser)
1. **Carosello T inverso su mobile:** la soglia swipe è 200px. Su schermi piccoli potrebbe essere troppo alta.
2. **Modali fullscreen:** `isFullscreen` prop su Globo3D. Verificare che i modali non escano dal viewport su mobile.
3. **Tabelle/griglie:** `grid-cols-1 sm:grid-cols-2 xl:grid-cols-3` — su tablet (768px) passa a 2 colonne, OK.

---

## 7. Problemi e interventi necessari (ordinati per priorità)

### Priorità 1 — Bloccanti
1. **Cablaggio componenti copiati:** 66 componenti sono dead code. Almeno 8 (AdBannerSlot, SupplyCompareHub, ProfileWalletModal, LanguageSelectorModal, GlobalSearchBar, EmergencyBeacon, PrivacyGate, LegalShieldAndModeration) vanno cablati per rendere l'app utilizzabile.
2. **Type errors TS:** `npm run lint` fallisce. Allineare tipi (CommerceShop, HaveWantListing, ReportTargetType, AbuseReportReason) o i componenti.

### Priorità 2 — Maggiori
3. **Fly-to satellitare non triggerabile:** cablare `focusedSatelliteId` a un selettore.
4. **geoOk dead code:** portare il guard da unified.
5. **Impostazioni non accessibili:** LanguageSelectorModal, PrivacyGate, LegalShieldAndModeration non renderizzati.
6. **Comparatore non accessibile:** SupplyCompareHub non renderizzato.
7. **Ricerca avanzata non accessibile:** GlobalSearchBar non renderizzato.

### Priorità 3 — Minori
8. **ScientificSatelliteModal** referenzia asset inesistenti → recuperare o escludere.
9. **Unificazioni 7 componenti** → merge manuale (diff salvati).
10. **GeographicMapBridge** → ricostruire se necessario.
11. **Base44 SDK** → installare quando rete disponibile.
12. **Cloudflare Worker** → deploy e collegamento.

---

## Distinzione verificato vs analizzato

| Verifica | Metodo | Stato |
|---|---|---|
| Build (`npm run build`) | CLI | ✅ Passa |
| Test (`npm test`) | CLI | ⚠️ 4 fallimenti preesistenti |
| TypeScript lint | CLI | ❌ ~30 errori |
| Immagini in public/ | CLI (find) | ✅ 63 file, texture OK |
| Asset cosmic mancanti | CLI (find) | ✅ Confermato mancanti |
| Globo 3D rendering | Browser | ❌ Non verificato (no browser) |
| Satelliti orbite/animazioni | Browser | ❌ Non verificato |
| Responsive layout | Browser | ❌ Non verificato |
| Flussi utente end-to-end | Browser | ❌ Non verificato |
| Upload foto/video | Browser | ❌ Non verificato |
| UX generale | Browser | ❌ Non verificato |

**Conclusione:** la verifica via CLI conferma che il progetto compila e i test preesistenti falliscono allo stesso modo. Le verifiche visive e funzionali nel browser non sono eseguibili in questo ambiente. Si raccomanda di eseguire la verifica manuale su device reali seguendo le fasi 3-7 del piano salvato in `.kilo/plans/1796921657628-ux-visual-verification.md`.Il report è stato generato. Nessuna modifica al codice è stata effettuata. Il backup `backup-pre-phase2` è disponibile.