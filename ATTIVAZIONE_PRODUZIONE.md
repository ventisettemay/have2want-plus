# Attivazione in produzione — esercente, QR e identificazione versione

Istruzioni operative. Nessun segreto compare in questo documento e nessun segreto
va scritto in un file del repository, in una issue, in una chat o in uno screenshot.

---

## 1. `FIREBASE_SERVICE_ACCOUNT_JSON` (segreto, obbligatorio)

Senza questo segreto la registrazione esercente non può funzionare: il Worker non
può firmare il Firebase Custom Token, quindi nessun utente Pi ottiene una sessione
Firebase e nessuna scheda viene scritta in `shops`.

### Come ottenerla

1. Firebase Console → progetto HAVE2WANT → ingranaggio → *Impostazioni progetto*.
2. Scheda *Account di servizio* → *Genera nuova chiave privata* → *Genera chiave*.
3. Si scarica un file JSON. Contiene `client_email` e `private_key`.

### Dove metterla

Cloudflare → Workers & Pages → Worker `urbano3d-api` → *Settings* → *Variables and
Secrets* → *Add* → tipo **Secret**, nome esatto:

```
FIREBASE_SERVICE_ACCOUNT_JSON
```

Valore: il contenuto completo del file JSON, incollato come testo unico.
Non va indentato, non va spezzato, non va convertito in base64.

### Alternativa, due segreti separati

Il codice accetta anche la coppia:

```
FIREBASE_CLIENT_EMAIL
FIREBASE_PRIVATE_KEY
```

Se si usa questa forma, `FIREBASE_PRIVATE_KEY` deve conservare le sequenze `\n`
come nel file originale.

### Verifica (nessun segreto esposto)

```bash
curl -s https://have2want-plus.ventisettemay.workers.dev/api/health \
  | python3 -c "import sys,json;print(json.load(sys.stdin).get('firebaseCustomAuthConfigured'))"
```

Atteso: `True`. Se resta `False`, il segreto non è stato salvato o è su un altro
Worker (attenzione: esistono più Worker, `urbano3d-api` è quello dell'app).

### Rotazione

Se il JSON viene esposto per errore: Firebase Console → *Account di servizio* →
eliminare la chiave compromessa → generare una nuova chiave → aggiornare il
segreto Cloudflare. Nessuna modifica al codice è necessaria.

---

## 2. `APP_URL` (variabile pubblica, consigliata)

Definisce il dominio canonico con cui vengono costruiti i QR. Se manca, il Worker
usa l'origine della richiesta: i QR restano validi, ma un QR generato da un altro
dominio punterebbe a quel dominio.

### Dove metterla

Cloudflare → Worker `urbano3d-api` → *Settings* → *Variables and Secrets* → *Add* →
tipo **Text**, nome `APP_URL`, valore:

```
https://have2want-plus.ventisettemay.workers.dev
```

In alternativa, nel `wrangler.toml` la riga è già predisposta e commentata
(sezione `APP_URL`): basta rimuovere il `#` e deployare. In console non serve
ridigitarla se è nel file.

### Verifica

```bash
curl -s "https://have2want-plus.ventisettemay.workers.dev/api/shop/public/<shopId>" \
  | python3 -c "import sys,json;d=json.load(sys.stdin);print(d.get('pageUrl'),d.get('qrUrl'))"
```

Atteso: entrambi gli indirizzi iniziano con il dominio configurato.

---

## 3. Identificazione della versione online (già nel codice)

Ogni build dichiara commit, ramo, ora e stato dell'albero:

| Elemento | Dove |
|---|---|
| `dist/version.json` | emesso da `vite.config.ts` (plugin `h2w-build-version`) |
| `GET /api/version` | `worker.ts`, legge `version.json` dagli asset |
| `__BUILD_COMMIT__` / `__BUILD_BRANCH__` / `__BUILD_TIME__` | iniettate nel bundle |
| `data-build-commit` sull'`<html>` + riga in console | `src/lib/buildInfo.ts` |

### Comando unico di verifica

```bash
npm run check-live                      # host di default
node scripts/check-live.mjs https://altro-host
```

Esce `0` solo se: commit online = `origin/main`, ramo = `main`, albero pulito.
Qualunque altra combinazione esce `1` con il motivo. Su una build precedente al
marchio risponde: *"la build online non dichiara la propria identità"*.

Regola: il deploy si considera concluso solo quando `npm run check-live` dà ✓.

---

## 4. Collaudo dopo l'attivazione

Da eseguire nell'ordine, su un telefono con Pi Browser e su un secondo dispositivo.

| # | Prova | Atteso |
|---|---|---|
| 1 | Login nel Pi Browser | `auth.currentUser.uid` presente, console mostra `[H2W build] <commit>` |
| 2 | Pubblicità → Promuovi attività | si apre "La tua attività", nessun prezzo |
| 3 | Compila e premi "Crea scheda e QR (gratis)" | messaggio di successo, nessun addebito |
| 4 | Firestore → `shops` | un documento con id `shop_<uid>`, `ownerUid` = uid Firebase |
| 5 | `/api/shop/public/<shopId>` | 200 con `pageUrl` e `qrUrl` |
| 6 | `/negozio/<shopId>` | pagina pubblica, nessun `ownerUid`, nessun telefono se non pubblico |
| 7 | Scansione QR da un altro dispositivo | apre `/negozio/<shopId>`, poi "Apri HAVE2WANT PLUS" → `/?negozio=<shopId>` |
| 8 | Ripeti la registrazione con lo stesso account | stessa scheda aggiornata, stesso QR, nessun secondo documento |
| 9 | `npm run check-live` | ✓ |

Se il passo 3 fallisce con "Accedi con Pi per registrare la tua attività", la
sessione Firebase non è attiva: tornare al punto 1.

---

## 5. Cosa non va toccato in questa fase

- Wallet e pagamenti Pi.
- Campagna pubblicitaria (passo 2): resta facoltativa e invariata.
- Iscrizione esterna: esclusa.
- Google Maps: nessun intervento.
