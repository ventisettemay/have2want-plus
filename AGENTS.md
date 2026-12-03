# AGENTS.md — HAVE2WANT PLUS (STANDARD H2W 1.1)

Istruzioni permanenti per gli agenti AI che lavorano in questo repository.

## Branch di lavoro e produzione
- Unico branch: `kilo/unified-h2w`.
- Non creare altri branch.
- Non modificare file fuori dal progetto.

## Standard H2W 1.1 (vincolante)
- Architettura T-Rovesciata (`HOME_INDEX = 5`).
- Auto-Hide 3s.
- Geo-Lingua con `LanguageContext`.
- Listini anti-frode Tier 1-3.
- Connettori isolati e nomenclatura `1.1` (eliminare file obsoleti sostituiti).
- Mantenere intatte le funzionalità 1.1 esistenti.

## Verifica e pubblicazione (gate di conferma)
1. Eseguire sempre `npm run verify:1.1` (0 errori).
2. Preparare il commit locale su `kilo/unified-h2w`.
3. **Fermarsi e chiedere conferma esplicita all'utente** prima di
   `git push origin kilo/unified-h2w`.
   Il push attiva il deploy automatico Cloudflare Workers su `ventisettemay.workers.dev`.

## Divieti
- Non inventare procedure non documentate nei file del repo.
- Non pushatare senza conferma.
- Non fare force-push senza autorizzazione.