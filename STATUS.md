# STATUS.md - Stato dei lavori

Aggiornato da `npm run stato`. La sezione generata non va modificata a mano.

<!-- INIZIO GENERATO -->
- Data: 2027-01-01T18:49:48.466Z
- Repository attivo: https://github.com/ventisettemay/have2want-plus.git
- Ramo: `port-fase-a-produzione` | commit: `36679058` | origin/main: `fc7b26d6`
- Ultimo commit: Arco: ruolo pulsante ripristinato, prop morta rimossa, linguette Chat riportate come prima, CHIAVI e STATUS aggiornati ()
- Modifiche non committate: nessuna
- Ultima verifica completa: tutto verde il 2027-01-01T18:48:18.120Z (6 controlli)
- URL live dichiarato: https://have2want-plus.ventisettemay.workers.dev
- Raggiungibilita live: HTTP 200
- Identita della build online: HTTP 200
<!-- FINE GENERATO -->

## Protezioni attive nel repository

1. Gli hook vivono in `scripts/githooks` e si attivano con `git config core.hooksPath scripts/githooks`, eseguito da `npm install` tramite `prepare`. Sono versionati, quindi valgono per ogni clone.
2. `pre-commit`: scansione segreti su file versionati e cronologia, piu controllo che regole e pipeline non siano state modificate (`.security/regole.sha256`, `.security/pipeline.sha256`).
3. `pre-push`: ripete i controlli e blocca il push diretto su `main` senza approvazione firmata.
4. `scripts/deploy-guard.mjs`: blocca `npm run deploy` se manca la chiave del proprietario, se HEAD non e `origin/main`, se l albero e sporco, se manca o e scaduta l approvazione, se la build viene da un altro commit o se esistono segreti aperti.
5. `scripts/approva-deploy.mjs`: unica via per creare un approvazione, richiede la chiave del proprietario. La firma HMAC non e replicabile senza la chiave.
6. `.github/workflows/verifica.yml`: su pull request e su rami non principali esegue segreti, regole, integrita, `tsc`, test e build. Non pubblica nulla.
7. `.github/CODEOWNERS`: ogni file richiede revisione del proprietario quando la protezione del ramo e attiva.
8. `npm run segreti|regole|integrita|chiavi|stato|verifica`: controlli richiamabili a mano e in CI.

## Protezioni da attivare a mano

### GitHub, su entrambi i repository (il token disponibile qui non ha permessi di amministrazione)
1. Settings, Branches, Add branch protection rule per `main`: Require a pull request before merging con 1 approvazione, Dismiss stale approvals, Require review from Code Owners, Require status checks con workflow `Verifica`, Require conversation resolution, Do not allow force pushes, Do not allow deletions, Restrict who can push solo al proprietario.
2. Settings, Code security: attivare Secret scanning e Push protection.
3. Settings, Environments: creare `produzione` con required reviewer il proprietario.
4. Settings, Actions, General: Workflow permissions su `Read repository contents`.
### Cloudflare (serve il pannello o un token)
5. Workers and Pages, `urbano3d-api`, Settings, Build, Branch control: ramo di produzione `main`; build e deploy dei rami non di produzione disattivati o limitati a preview.
6. Verificare se il collegamento Git e attivo e se il deploy su push e abilitato: se si, disattivarlo. Cloudflare non ha un cancello di approvazione nativo, quindi il blocco reale e ramo di produzione `main` piu protezione del ramo con PR approvata.
7. Creare un token API con permesso solo `Workers Scripts:Edit`, conservarlo fuori dal repository e usarlo solo al momento del deploy.
