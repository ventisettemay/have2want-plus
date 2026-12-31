# AGENTS.md — Punto di ingresso obbligatorio

Questo file vale per qualunque agente, umano o automatico, che intervenga su questo repository.

## Ordine di lettura obbligatorio, prima di qualsiasi modifica

1. `PROJECT_MASTER.md` — identità ufficiale del progetto, repository, host, URL live.
2. `HAVE2WANT-PLUS_v2.0_2026-12-16/08_ASSET_PUBBLICI_E_DOCUMENTI_v2.0_2026-12-16/REGOLA_TASSATIVA_ANTI_REGRESSIONE_v2.0_2026-12-16.md` — regole non derogabili.
3. `STATUS.md` — stato reale dei lavori e protezioni ancora da attivare.
4. `CHIAVI.md` — quali credenziali servono, dove vivono, quali mancano.

Nessuna modifica è ammessa prima di aver letto tutti e quattro.

## Divieti assoluti

1. Nessun deploy senza autorizzazione esplicita del proprietario, verificata da `scripts/deploy-guard.mjs` con chiave HMAC in possesso del solo proprietario.
2. Nessun push diretto su `main`. Si passa da pull request approvata dal proprietario.
3. Nessuna modifica a `REGOLA_TASSATIVA_ANTI_REGRESSIONE`, a `MANIFEST_v2.0_2026-12-16.sha256`, a `.github/`, a `wrangler.toml` o a `scripts/deploy-guard.mjs` senza autorizzazione esplicita.
4. Nessun segreto scritto in file versionati. Il repository è pubblico.
5. Nessuna cancellazione o svuotamento di funzioni per far sparire un errore.
6. Nessun repository, fork, branch o pipeline parallela per aggirare i controlli.

## Comandi obbligatori prima di consegnare

```
npm run segreti      # nessun segreto in file o cronologia
npm run regole       # regole e pipeline non modificate senza autorizzazione
npm run integrita    # impronte SHA-256 allineate al manifest
npx tsc --noEmit     # 0 errori
npx vitest run       # tutti verdi
npm run build        # build pulita
npm run stato        # rigenera STATUS.md
```

`npm run verifica` esegue l'intera sequenza.

## Pubblicazione

Il deploy avviene solo con `npm run deploy`, che passa da `scripts/deploy-guard.mjs`. Il guard rifiuta se manca una delle condizioni: chiave `H2W_DEPLOY_KEY` presente nell'ambiente, `HEAD` uguale a `origin/main`, albero pulito, approvazione valida per il commit corrente, nessun segreto aperto.

L'approvazione si crea solo con `npm run approva-deploy`, che richiede la stessa chiave. La chiave non è nel repository e non è nella cronologia: senza di essa nessun agente può pubblicare.

## Pagina pubblica negozio e QR

Le rotte `GET /negozio/<shopId>`, `GET /api/shop/public/<shopId>` e `GET /api/shop/public/<shopId>/qr.svg` espongono solo la proiezione pubblica definita in `server/shopPublicPage.ts`. Aggiungere campi a quella proiezione richiede autorizzazione esplicita: `ownerUid`, telefono (salvo `publicContact`), email e credenziali non escono mai. La chiave web Firebase non è un'autorizzazione: non va inserita nel documento servito al visitatore.

## Identità della versione online

Ogni build dichiara commit, ramo, ora e stato dell'albero: `dist/version.json` (plugin `h2w-build-version` in `vite.config.ts`), `GET /api/version` (`worker.ts`), costanti `__BUILD_COMMIT__`/`__BUILD_BRANCH__`/`__BUILD_TIME__` lette da `src/lib/buildInfo.ts`. `npm run check-live` confronta online e `origin/main` ed esce con errore se non coincidono o se l'albero era sporco. Un deploy è concluso solo con `check-live` verde.

## Registrazione esercente

Un esercente = un negozio = un QR. `shop.id` deriva dall'uid con `buildShopId()` (`src/lib/shopIdentity.ts`): vietato generare id da tempo casuale o rand. La scheda gratuita si crea nel passo 1 di `BusinessSponsorModal` con `buildMerchantShopPayload()`; la campagna a pagamento è il passo 2 e aggiorna lo stesso documento. Il salvataggio va sempre atteso e il fallimento mostrato: nessuna scrittura silenziosa.

## File di governo

`AGENTS.md`, `PROJECT_MASTER.md`, `STATUS.md`, `CHIAVI.md`, `.github/`, `scripts/` vivono nella radice e non vengono duplicati nell'archivio versionato, per non creare copie divergenti.

## Regole salvate (2026-12-27)

- **HOME**: globo 3D, quattro livelli verticali (Globo 3D, Geopolitico, Mappa 3D, Meteo Live), nessuna barra rotante nella testata.
- **13 pagine**: 0 Soccorso, 1 Profilo & Wallet, 2 Pubblicità, 3 Vetrina PIN, 4 DefiancePulse, 5 Chat, 6 HOME, 7 Marketplace, 8 Km0, 9 Prodotti del Mondo, 10 Market Esterni, 11 Track & Trick, 12 ActionFlow Hub.
- **Testata**: marchio HAVE2WANT solo in HOME; nome esatto sulle altre pagine; DefiancePulse, Track & Trick e ActionFlow Hub trattati come marchi HAVE2WANT (`PageLogo.tsx`, montato in `src/App.jsx`).
- **Nessun sistema di punti**: non esiste credito punti, né conversione punti↔π, né punti che pagano la pubblicazione. Pubblicare richiede pagamento in π con listino dello Stato -50% e Price Lock firmato dal server.
- **Valuta**: nessun USD in UI; importo in π più equivalente in valuta locale.
