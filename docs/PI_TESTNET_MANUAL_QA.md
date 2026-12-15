# Collaudo manuale Pi Testnet dentro Pi Browser

Procedura per verificare autenticazione, pagamento U2A, prelievo A2U e riconciliazione su Pi Testnet.
I test automatici coprono la logica, ma **non** provano l'integrazione reale con Pi: solo questa procedura lo fa.

## Cosa richiede Pi Browser o credenziali reali

| Attività | Serve Pi Browser | Serve PI_API_KEY Testnet | Serve PI_WALLET_SEED Testnet |
|---|---|---|---|
| Test A — autenticazione e `wallet_address` | sì | sì | no |
| Test B — pagamento U2A | sì | sì | no |
| Test C — prelievo A2U | sì | sì | sì |
| Test D — riconciliazione | sì | sì | sì |
| Test E — regola di rimborso | sì | sì | sì |
| Test F — fee reale | no | no | no |
| Test G — separazione reti | no | no | no |

## 0. Prerequisiti

- App Pi creata in Testnet con la relativa API key.
- Wallet Pi dell'app con saldo Testnet sufficiente per i prelievi di prova.
- Account Pioneer Testnet su cui eseguire l'accesso.
- Backend raggiungibile via HTTPS: Pi Browser accetta solo URL pubblici o sandbox.
- Build frontend con `VITE_PI_NETWORK="testnet"`.

## 1. Configurazione ambiente

Frontend (build):

```
VITE_PI_NETWORK="testnet"
```

Backend (Worker o Node):

```
PI_NETWORK="testnet"
PI_API_KEY="<chiave testnet>"
PI_WALLET_SEED="<seed del wallet app testnet>"
PI_WALLET_PUBLIC_KEY="<chiave pubblica corrispondente>"
PI_REQUIRE_VERIFIED_WALLET="true"   # consigliato in collaudo
```

Verifica preliminare:

```bash
curl -s https://<tuo-dominio>/api/pi/config | jq '{network, sandbox, horizonUrl, serverConfigured, a2uHorizonSigningConfigured}'
```

Atteso: `network: "testnet"`, `sandbox: true`, `horizonUrl: "https://api.testnet.minepi.com"`,
`serverConfigured: true`, `a2uHorizonSigningConfigured: true`.
Se `network` è `"unconfigured"` il collaudo non può iniziare: manca `PI_NETWORK`.

## 2. Test A — Autenticazione e `wallet_address`

1. Apri l'app dentro Pi Browser e premi "Accedi con Pi".
2. Concedi gli scope richiesti (`username`, `payments`, `wallet_address`).
3. Apri la console del browser e controlla l'oggetto restituito da `Pi.authenticate`.

Da registrare:

- `user.wallet_address` è presente? (sì/no)
- È una stringa `G...` di 56 caratteri?
- Coincide con l'indirizzo mostrato nel wallet Pi dell'account?
- L'interfaccia mostra "wallet verificato" oppure "wallet non verificato"?

Esito atteso: accesso riuscito. Il wallet può risultare **non verificato** se Pi non concede lo scope:
in quel caso l'app resta utilizzabile ma il prelievo usa l'indirizzo restituito da Pi al momento del pagamento.

Se il wallet è presente, salvane una copia: serve per confrontarlo con `to_address` nel Test C.

## 3. Test B — Pagamento U2A

1. Avvia un pagamento di test (es. 0.01 π) dall'interfaccia.
2. In Pi Browser conferma il pagamento.
3. Verifica nei log del backend la sequenza: `/api/pi/approve` → `/api/pi/complete`.
4. Apri l'explorer Testnet e cerca il `txid` restituito.

Esito atteso: pagamento completato, `txid` presente on-chain, nessun errore 4xx/5xx.
Se `/api/pi/complete` risponde 409, il pagamento risulta già completato: annotalo e passa al Test C.

## 4. Test C — Prelievo A2U (percorso felice)

Prerequisiti: saldo punti sufficiente e wallet app con fondi Testnet.

1. Richiedi un prelievo (es. 0.5 π) dall'interfaccia.
2. Attendi la risposta di `POST /api/pi/withdraw`.
3. Controlla il campo `status` nella risposta e il `txHash`.

Atteso:

- HTTP 200 con `status: "completed"`, `txHash` valorizzato, `mode: "live_pi_api"`.
- Il wallet dell'app risulta addebitato di 0.5 π più la fee di rete.
- Il wallet dell'utente risulta accreditato di 0.49 π (0.5 − 0.01).
- Il record `pi_a2u_payments` (D1) o `a2u_payments/{paymentId}` (Firestore) contiene
  `paymentId`, `txid`, `requestedPi`, `netPiSent`, `feeDeducted`, `status: "completed"`.
- Su Horizon la transazione ha `memo_text` uguale al `paymentId` e `fee_charged` ≤ 200000 stroops.

Verifica Horizon:

```bash
curl -s "https://api.testnet.minepi.com/transactions/<txid>" | jq '{fee_charged, memo_text, successful}'
```

## 5. Test D — Riconciliazione (complete fallito dopo invio on-chain)

Obiettivo: provare che, con transazione già on-chain, il sistema **non** crea un secondo pagamento
e **non** rimborsa i punti, ma ritenta solo il `complete`.

Preparazione (solo ambiente non di produzione):

```
PI_A2U_FORCE_COMPLETE_FAILURE="true"
```

Con questo flag il backend restituisce un errore simulato al posto della chiamata `complete`,
dopo che la transazione è già stata inviata a Horizon.

1. Richiedi un prelievo.
2. Atteso: HTTP 502 con `stage: "pi_payment_complete_failed"`, `txHash` valorizzato,
   `status: "reconciliation_required"`.
3. Verifica che il saldo punti **non** sia stato rimborsato e che il record abbia
   `status: "reconciliation_required"` e `txid` salvato.
4. Rimuovi il flag `PI_A2U_FORCE_COMPLETE_FAILURE` e riavvia il backend.
5. Chiama la riconciliazione:

```bash
curl -s -X POST https://<tuo-dominio>/api/pi/a2u/reconcile \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <accessToken Pi>" \
  -d '{"paymentId":"<paymentId del prelievo>"}' | jq
```

Atteso: HTTP 200, `status: "completed"`, `txid` invariato.

6. Verifica su Horizon che esista **una sola** transazione con quel memo.
7. Richiama la stessa riconciliazione: deve rispondere 200 con `idempotent: true` e non chiamare Pi.

Casi negativi da provare:

| Richiesta | Atteso |
|---|---|
| `paymentId` inesistente | 404 `A2U_RECORD_NOT_FOUND` |
| `paymentId` di un altro utente | 403 `A2U_UID_MISMATCH` |
| record senza txid | 409 `A2U_NO_ONCHAIN_TX` |
| senza `Authorization` | 401 |

## 6. Test E — Regola di rimborso

- Caso 1 (nessuna transazione on-chain): configura un `PI_WALLET_SEED` non valido o un wallet app
  senza fondi, richiedi un prelievo. Atteso: `status: "failed"`, nessun `txHash`, punti riaccreditati.
- Caso 2 (transazione on-chain presente): è il Test D. Atteso: nessun rimborso.

Confronta il saldo punti prima e dopo ogni caso e la presenza della voce di rimborso nello storico.

## 7. Test F — Fee reale

```bash
node scripts/pi-fee-check.mjs all
```

Lo script legge `fee_stats` e le ultime transazioni da Horizon Testnet e Mainnet.
Esito atteso: `base_fee=100000` (0.01 π) e nessuna fee osservata oltre 200000 stroops.

Misura del 2026-12-14:

| Rete | base_fee | fee_charged p50 | fee_charged p95 | fee_charged max | Ultime 5 transazioni |
|---|---|---|---|---|---|
| Testnet | 100000 | 100000 | 100000 | 118209 | 100000, 100000, 118209, 100000, 100000 |
| Mainnet | 100000 | 100000 | 100000 | 100000 | 100000 × 5 |

Nota: la fee di base è 0.01 π su entrambe le reti. In congestione la Testnet ha addebitato fino a
0.0118209 π. Il codice dichiara `max_fee = 200000` stroops (0.02 π): Stellar addebita solo il
necessario, quindi l'utente paga 0.01 π salvo congestione.

## 8. Test G — Separazione reti

1. Con backend `PI_NETWORK="testnet"` e frontend `VITE_PI_NETWORK="mainnet"`, avvia un pagamento.
   Atteso: blocco prima di qualsiasi transazione con messaggio di reti incoerenti.
2. Rimuovi `PI_NETWORK` dal backend e richiedi un prelievo.
   Atteso: HTTP 503 `PI_NETWORK_UNCONFIGURED`, nessun addebito punti.
3. Ripristina la configurazione corretta.

## 9. Dove guardare i dati

| Dato | Posizione |
|---|---|
| Stato prelievo | D1 `pi_a2u_payments`, Firestore `a2u_payments/{paymentId}`, altrimenti memoria dell'isolate |
| Punti e storico | Firestore `wallets/{uid}` |
| Pagamenti U2A | Firestore `pi_payments/{paymentId}` |
| Idempotenza | D1 `pi_idempotency` / Firestore `pi_idempotency` |
| Transazione | Horizon Testnet per `txid` |

## 10. Tabella risultati

| Test | Esito | Data | Note |
|---|---|---|---|
| A — autenticazione e `wallet_address` | da eseguire | | |
| B — pagamento U2A | da eseguire | | |
| C — prelievo A2U | da eseguire | | |
| D — riconciliazione | da eseguire | | |
| E — regola di rimborso | da eseguire | | |
| F — fee reale | eseguito (solo Horizon) | 2026-12-14 | 100000 stroops su Testnet e Mainnet |
| G — separazione reti | da eseguire | | |

## 11. Limiti di questa procedura

- Non verifica la disponibilità dello scope `wallet_address` per tutte le app Pi: dipende dall'account e dall'app.
- Non prova il comportamento di Pi in caso di timeout di rete durante `complete`.
- Non copre la riconciliazione automatica multi-isolate su Cloudflare: va osservata nei log di produzione.
- La fee può cambiare: rieseguire il Test F prima di ogni rilascio.
