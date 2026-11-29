# CHANGELOG — HAVE2WANT PLUS (kilo/unified-h2w)

## [2026-11-29] — Allineamento T-layout e regole utenti/pubblicità/esercenti

### 1. Componenti recuperati da aistudio_repo
I seguenti 12 componenti sono stati copiati da `/tmp/kilo2/aistudio_repo/src/components/` in `src/components/` e allineati al T-layout. Tutti differivano dalla versione corrente e sono stati sostituiti con la versione di aistudio_repo:

| Componente | Percorso | Azione |
|------------|----------|--------|
| DiscreetAIAssistant | `src/components/DiscreetAIAssistant.tsx` | Copiato da aistudio_repo |
| CreateListingModal | `src/components/CreateListingModal.tsx` | Copiato da aistudio_repo + rimosso sistema punti |
| HomeFeedView | `src/components/HomeFeedView.tsx` | Copiato da aistudio_repo |
| GlobalSearchBar | `src/components/GlobalSearchBar.tsx` | Copiato da aistudio_repo |
| RotatingCategoryBar | `src/components/RotatingCategoryBar.tsx` | Copiato da aistudio_repo |
| PiVerificationModal | `src/components/PiVerificationModal.tsx` | Copiato da aistudio_repo |
| AuthorshipCertificateModal | `src/components/AuthorshipCertificateModal.tsx` | Copiato da aistudio_repo |
| CertifiedMeetingPointsModal | `src/components/CertifiedMeetingPointsModal.tsx` | Copiato da aistudio_repo |
| LegalWelcomeShield | `src/components/LegalWelcomeShield.tsx` | Copiato da aistudio_repo |
| SalvavatuttoArchive | `src/components/SalvavatuttoArchive.tsx` | Copiato da aistudio_repo (export rinominato: `ConoscenzeMestieriArchive` → `SalvavatuttoArchive`) |
| DriveExporter | `src/components/DriveExporter.tsx` | Copiato da aistudio_repo |
| DedicatedCategoryPage | `src/components/DedicatedCategoryPage.tsx` | Copiato da aistudio_repo (diff verificato: differisce dalla versione corrente) |

**Nota:** `App.jsx` import aggiornato: `ConoscenzeMestieriArchive` → `SalvavatuttoArchive`.

### 2. App.jsx — T-layout e handler collegati
- Aggiunto commento data: `// Aggiornato il: 2026-11-29` in testa al file
- `onAddSponsoredBusiness` (riga 777): collegato a `publishShopToCloud(newBiz)` con salvataggio su Firestore e aggiornamento stato `sponsoredBusinesses`
- `onSelectListing` (riga 898): collegato a `handleBuildingSelect(listing)` che imposta `selectedHandshakeListing` e mostra toast
- Aggiunto stato `sponsoredBusinesses` e funzione `handleBuildingSelect`
- Aggiunto import `publishShopToCloud` da `@/lib/firestoreService`

### 3. CreateListingModal — 100% gratis, zero punti
- Rimosso import `spendPoints` / `awardPoints` da `communityRewardsService`
- Rimosso blocco costo punti (2 punti semplice / 4 punti con AI voce)
- Rimossa chiamata `awardPoints` post-pubblicazione
- Aggiunto stato `adsWatched` (0, 1, 2) e `awaitingSecondAd`
- Aggiunto `useEffect` che resetta il contatore annunci all'apertura del modal
- Flusso pubblicazione: 1 annuncio all'avvio → compila → 1 annuncio alla pubblicazione → annuncio online
- Messaggio toast aggiornato: "Annuncio online dopo 2 annunci pubblicitari. 100% gratis, zero punti."
- Aggiunto commento data: `// Aggiornato il: 2026-11-29`

### 4. Vetrine esercenti — prezzi reali + sconto + conversione Pi
Applicato a `VetrinaKmZero.tsx`, `BachecaLavoroP2P.tsx`, `VetrinaAgenziePaywall.tsx`:
- Rimosso `useH2W` / `deductMerchantSubscription` (sistema punti)
- Aggiunto import `getCountryAdPricingByType` da `@/lib/countryAdvertisingPricing`
- Selezione durata: GIORNALIERO / SETTIMANALE / MENSILE
- Calcolo prezzo in base al paese (IT), tipo `INTERNAL_LISTING_AD`, durata e coefficiente lancio (0.2)
- Sconto 50% applicato automaticamente se l'esercente accetta Pi Coin
- Conversione Pi ↔ USDT visibile in tempo reale
- Pubblicazione gratuita (zero punti, zero costi)
- Aggiunto commento data: `// Aggiornato il: 2026-11-29` in ogni file

### 5. firestoreService.ts — funzioni Firebase mancanti
- Aggiunto commento data: `// Aggiornato il: 2026-11-29` in testa al file
- Aggiunta `upvoteGuideInCloud(guideId, voterUid)`: registra upvote su guida Salvavatutto su Firestore
- Aggiunta `sendChatMessageToCloud(message)`: persiste messaggio chat P2P su Firestore (collezione `chat_messages`)

### 6. Regole applicate
- **Utenti:** 100% gratis, zero punti per creazione annunci. Clicca crea → 1 annuncio → compila → 1 annuncio → online
- **Pi Browser test:** 0.25π solo come test tecnico di pagamento, mai costo per l'utente
- **Prezzi:** valore reale di mercato in valuta locale + sconto (coefficiente lancio 0.2 o 50% Pi) + conversione Pi al cambio reale 24h

### 7. File modificati/creati (con commento data)
- `src/App.jsx`
- `src/lib/firestoreService.ts`
- `src/components/CreateListingModal.tsx`
- `src/components/have2want/VetrinaKmZero.tsx`
- `src/components/have2want/BachecaLavoroP2P.tsx`
- `src/components/have2want/VetrinaAgenziePaywall.tsx`
- `src/components/DiscreetAIAssistant.tsx`
- `src/components/HomeFeedView.tsx`
- `src/components/GlobalSearchBar.tsx`
- `src/components/RotatingCategoryBar.tsx`
- `src/components/PiVerificationModal.tsx`
- `src/components/AuthorshipCertificateModal.tsx`
- `src/components/CertifiedMeetingPointsModal.tsx`
- `src/components/LegalWelcomeShield.tsx`
- `src/components/SalvavatuttoArchive.tsx`
- `src/components/DriveExporter.tsx`
- `src/components/DedicatedCategoryPage.tsx`
- `CHANGELOG.md` (nuovo file)

### 8. Non modificato (per decisione utente)
- Nessun commit, push, deploy o nuovo branch
- Modifiche P3 (Globo3D) non committate nel working tree mantenute
- Nessun servizio AI generativo esterno aggiunto (nessuna chiamata OpenAI/Anthropic/Claude/Gemini)
