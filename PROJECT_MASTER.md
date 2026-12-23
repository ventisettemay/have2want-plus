# PROJECT_MASTER.md — Identità ufficiale del progetto

## Documenti di riferimento già esistenti

- `HAVE2WANT_MASTER_SPECIFICATION_v1.0.md` — specifica ufficiale del progetto. Non va modificata.
- `CERTIFICATE_OF_AUTHORSHIP.md` — attestazione di paternità.
- `HAVE2WANT_HANDS_HANDOFF.md` — passaggio di consegne.
- `HAVE2WANT-PLUS_v2.0_2026-12-16/` — archivio versionato canonico (`01_`–`08_`), con indice e impronte SHA-256.
- `HAVE2WANT-PLUS_v2.0_2026-12-16/08_ASSET_PUBBLICI_E_DOCUMENTI_v2.0_2026-12-16/REGOLA_TASSATIVA_ANTI_REGRESSIONE_v2.0_2026-12-16.md` — regole non derogabili.

Questo file non riscrive l'identità del progetto: la richiama e dice dove vivono le cose.

## Repository

| Repository | Ruolo | Visibilità | Ramo predefinito |
|---|---|---|---|
| `ventisettemay/have2want-plus` | progetto collegato alla produzione | pubblico | `main` |
| `ventisettemay/have2want-aistudio` | copia di lavoro AI Studio | pubblico | `main` |

## Pubblicazione

| Elemento | Valore |
|---|---|
| Host dichiarato dal proprietario | Cloudflare Workers |
| URL live | `https://have2want-plus.ventisettemay.workers.dev` |
| Worker | `urbano3d-api` (`wrangler.toml`) |
| Asset statici | `./dist` con fallback SPA, `run_worker_first = true` |
| Meccanismi presenti nel repository | deploy manuale con `wrangler deploy`; nessuna pipeline GitHub di deploy; CodeQL attivo |
| Meccanismo Cloudflare lato pannello | da verificare dal proprietario: Workers Builds e ramo di produzione |

Il repository non è la fonte dell'URL live: lo è il pannello Cloudflare. Le protezioni lato repository non fermano una ricostruzione automatica configurata nel pannello.
