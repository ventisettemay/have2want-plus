# Delta v3.0 da integrare

Qui c'e' il materiale del progetto `HAVE2WANT-PLUS_v3.0_2027-01-01/` (manifest
verificato, 383/383 OK) che **non** e' stato ancora montato in produzione,
perche' i due repository sono avanti su componenti diversi e una sostituzione
in blocco toglie funzioni (verificato: 22 file di test rossi, `tsc` 94 errori).

- `src/components/have2want/` : i 9 componenti assenti in produzione.
- `src/__tests__/`, `tests/`   : test v3.0 che descrivono API server diverse.
- `server/`                    : moduli v3.0 sostituiti da implementazioni di
                                 produzione piu' avanzate (Urbano3D, shopPublicPage).

Regola di integrazione: si monta un componente alla volta con il suo parent,
`npx tsc --noEmit` e `npx vitest run` verdi prima di passare al successivo.
