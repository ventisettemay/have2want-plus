# Segreti esposti - registro

Elenco delle esposizioni rilevate, senza valori. Finche contiene voci `- [APERTA]`, `scripts/deploy-guard.mjs` blocca la pubblicazione.

Una voce si chiude solo dopo revoca o rotazione della credenziale, non dopo la cancellazione dal file.

## Aperte (bloccano il deploy)

(nessuna)

## Chiuse, con prova

- [CHIUSA 2026-12-23] credenziale GitHub | `.git/config`, non versionato | token di accesso GitHub incorporato nell'URL del remote `origin` | prova di revoca: con quel token `GET https://api.github.com/user` risponde HTTP 401 "Bad credentials" il 2026-12-23T17:38:55Z, mentre `GITHUB_TOKEN` dell'ambiente, con lo stesso metodo, risponde HTTP 200 | azione eseguita: URL del remote ripulito dal token, autenticazione affidata a un credential helper che legge `GITHUB_TOKEN` a runtime, nessun segreto scritto su disco

## Verificate, senza blocco

- chiave web Firebase | `firebase-applet-config.json` e copia archiviata | chiave API web del progetto Firebase, visibile al client per definizione | azione consigliata: restringere per dominio e per API nella console Google Cloud | revoca non necessaria
- fixture di test | `tests/*` e archivio `07_TEST_SUITE` | valori fittizi (`test-secret`, `Bearer fake`, chiavi di esempio) | nessuna azione
- intestazione PEM | `server/firebaseAuthToken.ts`, `server/firestoreWalletSync.ts` | e una espressione regolare che rimuove l'intestazione, non una chiave | nessuna azione
