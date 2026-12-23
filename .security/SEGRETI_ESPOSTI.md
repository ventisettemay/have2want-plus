# Segreti esposti - registro

Elenco delle esposizioni rilevate, senza valori. Finche contiene voci `- [APERTA]`, `scripts/deploy-guard.mjs` blocca la pubblicazione.

Una voce si chiude solo dopo revoca o rotazione della credenziale, non dopo la cancellazione dal file.

## Aperte (bloccano il deploy)

- [APERTA] credenziale GitHub | `.git/config`, non versionato | token di accesso GitHub incorporato nell'URL del remote `origin` | azione: revocare il token e rigenerarlo, poi impostare il remote senza token | nota: la sola rimozione dall'URL non basta, il token resta valido finche non viene revocato

## Verificate, senza blocco

- chiave web Firebase | `firebase-applet-config.json` e copia archiviata | chiave API web del progetto Firebase, visibile al client per definizione | azione consigliata: restringere per dominio e per API nella console Google Cloud | revoca non necessaria
- fixture di test | `tests/*` e archivio `07_TEST_SUITE` | valori fittizi (`test-secret`, `Bearer fake`, chiavi di esempio) | nessuna azione
- intestazione PEM | `server/firebaseAuthToken.ts`, `server/firestoreWalletSync.ts` | e una espressione regolare che rimuove l'intestazione, non una chiave | nessuna azione
