# DESIGN SOLUTION — HAVE2WANT PLUS

**Revisione visuale e miglioramento dell'esperienza utente**

Basata sul progetto attuale (`/workspace/app`, branch `recovery/ai-studio-restore`) e sul rapporto UX già prodotto. Non ripete verifiche architetturali. Non reintroduce componenti cosmic esclusi.

## Principi di design (non negoziabili)

1. **Identità HAVE2WANT PLUS preservata**: colori brand (amber/emerald/sky/rose per sezione), tipografia `font-black` per titoli, Tailwind utility-first.
2. **Nessun backend/AI/DB modificato** per interventi puramente grafici.
3. **Componenti esistenti riusati**, non sostituiti. Le modifiche sono additive (nuove classi, nuovi wrapper, nuove immagini).
4. **Responsive mobile-first**: breakpoint sm(640) md(768) lg(1024) xl(1280).
5. **Accessibilità**: contrasto WCAG AA, touch target ≥44px, focus visible.

## 1. HOME e navigazione

### Stato attuale
- `PageShell` (InvertedTPages.tsx:51) è un container `bg-black` senza header/footer condiviso.
- Ogni pagina ha il proprio header con icona + titolo + sottotitolo (pattern ripetuto 11 volte).
- Il carosello T inverso ha 11 pagine orizzontali + 4 livelli verticali.
- `FloatingMenu` (ui/FloatingMenu.tsx) esiste ma non è cablato globalmente.

### Problemi
- Header duplicato in ogni pagina (codice ripetuto, inconsistenza visiva).
- Nessun indicatore di posizione nel carosello (dot/pill).
- `FloatingMenu` non utilizzato → menu contestuale assente.
- LED indicators (`LedIndicatorPro`, `BarraCategorieLed`) copiati ma non cablati.

### Soluzione proposta
1. **Header condiviso `PageHeader`** component: icona + titolo + sottotitolo + breadcrumb. Sostituisce i 11 header duplicati. Colori per sezione (rose/amber/sky/emerald).
2. **CarouselIndicator**: pill orizzontale con 11 dot, posizione corrente evidenziata. Posizionato in basso al centro (mobile) o laterale (desktop).
3. **Cablaggio FloatingMenu**: menu contestuale con azioni rapide (Home, Profilo, Impostazioni, Soccorso). Posizione: bottom-right su mobile, top-right su desktop.
4. **Cablaggio BarraCategorieLed**: barra LED sotto l'header per navigazione rapida tra categorie. Usare i colori brand per ogni categoria.
5. **Rimozione disordine**: eliminare wrapper ridondanti (`max-w-5xl mx-auto` ripetuto). Usare un unico container con padding responsive.

### Schermate interessate
- `InvertedTPages.tsx` (tutte le 11 pagine)
- `App.jsx` (carosello, swipe, pageElementsRef)
- `HomeFeedView.tsx` (feed principale)

---

## 2. Globo 3D e satelliti

### Stato attuale
- `Globo3D.jsx`: sfera con texture politica, satelliti orbitali, controlli zoom/rotazione.
- `MapView3DContainer.jsx`: container con filtri territoriali, banner rotante, lista annunci.
- Satelliti: icone, orbite animate, click → funzione.

### Problemi
- Texture terrestri a bassa risoluzione (2048×1024) → pixellate su schermi grandi.
- Satelliti non hanno tooltip/label chiari su hover.
- Il fly-to satellitare non è triggerabile (focusedSatelliteId = null).
- Nessun indicatore di "satellite selezionato" visivo.

### Soluzione proposta
1. **Texture HD**: sostituire `earth_atmos_2048.jpg` con versione 4096×2048 (se disponibile) o migliorare il filtro di upscaling. Aggiungere normal map + specular map già presenti.
2. **Tooltip satellitare**: su hover, mostrare nome + funzione (es. "Sentinel-2 — Monitoraggio territoriale"). Usare `title` nativo o tooltip custom.
3. **Satellite highlight**: quando selezionato, orbita evidenziata in amber, satellite ingrandito 1.5×, label fissa.
4. **Fly-to trigger**: cablare `focusedSatelliteId` a un pulsante "Vai al satellite" nella lista satelliti. Animazione smooth 1.5s.
5. **Loading state**: spinner durante il caricamento texture WebGL (evita flash nero).
6. **Controlli zoom**: pulsanti +/- più visibili (attualmente piccoli). Aggiungere indicatore livello zoom (Macro/Urban).

### Schermate interessate
- `Globo3D.jsx`
- `MapView3DContainer.jsx`
- `OrbitalSatellitesHub.tsx`
- `SatelliteSystem3D.tsx`

---

## 3. Immagini fotografiche

### Stato attuale
- Texture globo fotografiche (NASA NaturalEarth) ✅
- Nessuna immagine fotografica per marketplace, profili, pubblicità, emergenze.
- Componenti cosmic (esclusi) avevano immagini placeholder Unsplash generiche.

### Soluzione proposta
1. **Marketplace**: ogni annuncio deve avere almeno 1 foto. Usare `src/assets/images/` con foto reali di prodotti/servizi. Fallback: icona categoria + gradiente brand.
2. **Profili**: avatar circolare con fallback iniziali (colore brand). Non usare placeholder generici.
3. **Pubblicità**: CreativeStudio genera immagini AI (Gemini). Usare thumbnail 16:9 con overlay titolo.
4. **Emergenze**: icone SVG vettoriali (non foto) per chiarezza. Mappa con marker fotografici per presidi.
5. **Pagine informative**: hero image realistica per ogni sezione (es. soccorso → foto squadra soccorso, marketplace → foto mercato).
6. **Impostazioni**: nessuna immagine, solo icone + testo.

### Componenti da modificare
- `CreateListingModal.tsx` (upload foto con anteprima)
- `HomeFeedView.tsx` (thumbnail annunci)
- `GlobalMarketplaceView.tsx` (griglia prodotti con foto)
- `VetrinaKmZero.tsx` (foto prodotti Km0)
- `CreativeStudio.tsx` (anteprima creatività)

---

## 4. Impostazioni e profilo

### Stato attuale
- `LanguageSelectorModal` copiato, non cablato.
- `PrivacyGate` copiato, non cablato.
- `LegalShieldAndModeration` copiato, non cablato.
- `ProfileWalletModal` copiato, non cablato.
- `PioneerRewardsHubModal` cablato in InvertedTPages.

### Soluzione proposta
1. **Pagina Profilo dedicata** (nuova pagina nel carosello o modale fullscreen) con sezioni:
   - Avatar + nome + badge ruolo
   - Wallet Pi (saldo, transazioni)
   - Punti comunitari (H2W)
   - Impostazioni (lingua, privacy, notifiche, posizione)
   - Gestione account (logout, elimina account)
2. **Impostazioni raggruppate**: card con icona + titolo + descrizione + toggle/selector. Pattern: `SettingRow` component (icona, label, controllo).
3. **Privacy**: toggle "Modalità Discreta" (geoPrivacy) con spiegazione visiva (mappa con raggio 2.5km).
4. **Lingua**: selector con bandiere + nome lingua. Salvataggio in localStorage + Firebase.
5. **Posizione**: mappa con pin draggable + conferma. Salvataggio in Firebase.
6. **Notifiche**: toggle per tipo (chat, marketplace, emergenze, pubblicità).

### Componenti da cablare
- `LanguageSelectorModal`
- `PrivacyGate`
- `LegalShieldAndModeration`
- `ProfileWalletModal`

---

## 5. Pubblicazioni, fotografie e video

### Stato attuale
- `CreateListingModal.tsx`: form creazione annuncio con upload.
- `ListingDetailModal.tsx`: visualizzazione dettaglio.
- `VideoChatModal.tsx`: videochat.
- `VoiceNoteChat.jsx`: note vocali.
- `VideoCreator.tsx`: creazione video.

### Soluzione proposta
1. **Creazione pubblicazione**: wizard a 3 step (1: foto/video, 2: dettagli, 3: anteprima/conferma). Progress bar in alto.
2. **Upload foto**: drag-and-drop zone + preview thumbnail con possibilità di riordinare/eliminare. Formato accettato: JPG/PNG/WebP, max 5MB.
3. **Upload video**: registrazione da webcam o upload file. Preview con player inline. Formato: MP4/WebM, max 50MB.
4. **Anteprima nel feed**: thumbnail 16:9 con overlay titolo + prezzo. Hover → zoom leggero.
5. **Apertura a schermo intero**: modal con galleria swipe (mobile) o lightbox (desktop).
6. **Commenti**: thread indentato, avatar, timestamp. Input con emoji picker.
7. **Condivisione**: pulsanti Pi Network, copia link, QR code.
8. **Gestione contenuti**: menu "..." con modifica/elimina/segnala. Solo proprietario vede modifica/elimina.

### Componenti da modificare
- `CreateListingModal.tsx`
- `ListingDetailModal.tsx`
- `HomeFeedView.tsx`
- `VideoChatModal.tsx`
- `VideoCreator.tsx`

---

## 6. Esperienza utente

### Valutazione dal punto di vista utente
1. **Ogni funzione deve essere individuabile**: icona + label, non solo icona.
2. **Ogni azione deve avere feedback**: toast per successo/errore, spinner per caricamento, conferma per azioni distruttive.
3. **Navigazione consistente**: pulsante "Indietro" sempre in alto a sinistra, "Home" sempre accessibile.
4. **Errori chiari**: messaggi in italiano, non codici tecnici. Suggerire azione correttiva.
5. **Stati vuoti**: quando non ci sono dati, mostrare illustrazione + testo + CTA (es. "Nessun annuncio. Pubblica il primo!").

### Soluzione proposta
1. **Toast system**: già presente (sonner). Standardizzare messaggi (successo verde, errore rosso, info blu).
2. **Loading states**: skeleton loader per feed, spinner per azioni.
3. **Empty states**: componente `EmptyState` (icona + titolo + descrizione + CTA).
4. **Error boundaries**: già presente (`ErrorBoundary.jsx`). Verificare che mostri messaggio user-friendly.

---

## 7. Responsive

### Breakpoint target
| Device | Width | Layout |
|---|---|---|
| Smartphone | 375-414px | 1 colonna, menu bottom, touch target 44px |
| Tablet | 768-820px | 2 colonne, sidebar collapsible |
| Desktop | 1280-1920px | 3 colonne, sidebar fissa, hover states |

### Soluzione proposta
1. **Mobile-first**: progettare per 375px, poi espandere.
2. **Touch targets**: min 44×44px per tutti i pulsanti interattivi.
3. **Swipe gestures**: carosello con swipe nativo (già implementato).
4. **Modali**: fullscreen su mobile, centered su desktop.
5. **Globo**: altezza 60vh su mobile, 80vh su desktop.
6. **Feed**: 1 colonna mobile, 2 tablet, 3 desktop.

---

## 8. Metodo di lavoro

### Cosa fare
1. Presentare le proposte visuali (questo documento) per ogni schermata.
2. Per ogni schermata: screenshot attuale (se browser disponibile) + mockup testuale delle modifiche.
3. Distinguere "verificato nel browser" da "analizzato nel codice".
4. Non sovrascrivere funzionalità operative.
5. Mantenere il backup `backup-pre-phase2`.

### Cosa NON fare
- Non creare concept grafico scollegato dall'app.
- Non modificare backend, auth, database, servizi AI.
- Non reintrodurre componenti cosmic esclusi.
- Non eliminare funzioni esistenti.

### Ordine di implementazione consigliato
1. Header condiviso + CarouselIndicator + FloatingMenu (HOME/navigazione)
2. Globo 3D: tooltip, highlight, loading state
3. Immagini fotografiche: marketplace, profili, pubblicità
4. Impostazioni: cablaggio componenti esistenti
5. Pubblicazioni: wizard, upload, anteprime
6. UX: toast, loading, empty states, error boundaries
7. Responsive: verifica e fix per breakpoint

### Deliverable
- Per ogni punto: lista file da modificare, classi Tailwind da aggiungere/cambiare, componenti da cablare.
- Screenshot prima/dopo (se browser disponibile).
- Nessun deploy.

---

**Obiettivo finale:** HAVE2WANT PLUS deve sembrare e funzionare come un'applicazione professionale, fotografica, intuitiva e piacevole, senza perdere le funzionalità esistenti.
