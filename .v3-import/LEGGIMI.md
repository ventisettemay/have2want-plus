# Residuo v3.0 non integrato

Aggiornato il 2027-01-01. Del delta v3.0 (36 file) **restano qui 11 file**, tutti
bloccati da decisioni di prodotto o da contratti server diversi. Tutto il resto e'
stato montato in produzione, un pezzo alla volta, con `npx tsc --noEmit` e
`npx vitest run` verdi dopo ogni passo.

## Cosa e' stato integrato

- 9 componenti `src/components/have2want/`: `CommunityRadioPlayer`, `MarketplaceNuovoDetailPage`,
  `MarketplaceUsatoDetailPage`, `NuovoAnnuncioMarketPage`, `PiWalletPanel`, `PrivateAdminHub`,
  `SpotPreviewModal`, `UnifiedAIStudio`, `VoiceAdCreatorModal`.
- 6 moduli `src/lib/`: `barcodeProductService`, `creativeImageGenerator`,
  `globalIntelligenceNetwork`, `marketplaceClient`, `merchantPublicSyncService`, `voiceAdService`.
- 8 test in `tests/`: `data_origin_and_reviews`, `external_order_manager_phase5`,
  `global_intelligence_network`, `phase6_exchange_supplier_connectors`,
  `phase7_delivery_and_notifications`, `phase8_affiliate_engine`,
  `pi_blockchain_monitor_phase4`, `voice_ad_service`.
- `server/zeroRewardPolicy.ts` era identico byte per byte: nessun lavoro, rimosso da qui.

Scelte fatte, per non duplicare la verita':

- `src/lib/urlSafety.ts` non e' stato copiato: in produzione esiste `src/lib/safeUrl.ts`
  con `toSafeExternalUrl`, e i due componenti Marketplace importano da li'.
- `AUDIO_SPOT` e' stato aggiunto al catalogo listino (`countryAdvertisingPricing.ts`)
  con moltiplicatore 0,70, il valore che il test v3.0 `voice_ad_service` verifica
  (14/7, 70/35, 252/126 Pi su base GLOBAL 100). Non e' un prezzo inventato: e' quello
  scritto nel test v3.0.
- `resolvePricingCountryCode` e' stato aggiunto accanto al catalogo territoriale,
  perche' in produzione `priceLockClient` non lo espone.

## Cosa resta qui, e perche'

| File | Blocco |
| --- | --- |
| `.v3-import/src/lib/urlSafety.ts` | Semantica piu' stretta del `safeUrl` di produzione (blocca anche URL relativi e `mailto`). Tenerli entrambi crea due verita': serve una decisione. |
| `.v3-import/server/adsReadOnlyRoutes.ts` | Modulo Express per `/api/ads/counter` e `/api/ads/stats`. In produzione la rotta live e' nel Worker (`worker.ts`), con contratto diverso (contatori per `adId`). Montarlo darebbe due risposte diverse allo stesso percorso. |
| `.v3-import/tests/ads_readonly_api.test.ts` | Stesso blocco del modulo sopra: testa il router Express, non la rotta del Worker. |
| `.v3-import/tests/a2u_reconciliation_recovery.test.ts` | Pretende nome database Firestore, 409 sulle riconciliazioni concorrenti e persistenza `txid` che il `server/a2uReconciliation.ts` di produzione non ha. |
| `.v3-import/tests/chat_listing_integration.test.ts` | Pretende la rimozione di `PuntoIncontro`/`CertifiedMeetingPointsModal` e delle rotte `/api/handshakes`: e' una scelta di prodotto. |
| `.v3-import/tests/external_wallet_manager_phase3.test.ts` | Presuppone uno stato `integrationsStatus.configured` che il percorso di render di produzione non fornisce. |
| `.v3-import/tests/marketplace_phase2_infra.test.ts` | Vuole regole Firestore, blueprint e indici per 9 collezioni: tocca la sicurezza del database. |
| `.v3-import/tests/phase9_pi_sdk_external_bridge.test.ts` | Vuole `PrivateAdminHub` montato in `InvertedTPages`. Il componente c'e' ma va deciso il punto di ingresso riservato all'amministratore. |
| `.v3-import/tests/security_alignment.test.ts` | Dipende da `urlSafety` (vedi sopra). |
| `.v3-import/tests/tracktrick_comparator_ui.test.ts` | Vuole `PriceComparator` e `TrackTrickPage` migrati da `universalComparatorLegacy` a `universalComparator` (API diversa) e la cancellazione del file legacy. |
| `.v3-import/tests/zero_reward_phase1.test.ts` | Vuole azzerati punti (`WELCOME_BONUS_POINTS`, `SERVER_EARN_ACTION_RATES`) e rimosse le conversioni USD in `server/firestoreWalletSync.ts`: e' economia del wallet, non si tocca senza autorizzazione. |

## Prossimo passo: collegamento alle rotte

I 9 componenti sono nel repository, tipizzati e verdi, ma nessuna pagina li
importa ancora: finche' non vengono collegati non entrano nel bundle e non sono
raggiungibili dall'utente. Il collegamento non e' stato fatto perche' richiede
scelte di prodotto:

- `CommunityRadioPlayer` e `VoiceAdCreatorModal` hanno bisogno di una pagina che
  li ospiti (la radio comunitaria non e' fra le 16 pagine attuali).
- `MarketplaceNuovoDetailPage` e `MarketplaceUsatoDetailPage` andrebbero a
  sostituire le schede dettaglio oggi in uso: e' un cambio di comportamento
  visibile, non un'aggiunta.

## Regola per chi riprende

Un file alla volta, con `npx tsc --noEmit` e `npx vitest run` verdi prima del
successivo. Nessuna sostituzione in blocco: e' gia' stato verificato che rompe
22 file di test e produce 94 errori `tsc`.
