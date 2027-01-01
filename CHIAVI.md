# CHIAVI.md — Inventario delle credenziali

Nessun valore è scritto qui. Il repository è pubblico: i valori vivono solo in `.env` locale (ignorato da Git), nei secret del Worker e nei secret di GitHub Actions.

| Nome | A cosa serve | Dove vive il valore | Stato |
|---|---|---|---|
| `CF_ACCOUNT_ID` | identificativo account Cloudflare per il deploy del Worker | `.env` locale, secret GitHub | da fornire |
| `CF_API_TOKEN` | token con permesso di scrittura sui Worker. Senza, nessun deploy da qui | `.env` locale, secret GitHub | mancante |
| `H2W_DEPLOY_KEY` | chiave che autorizza la pubblicazione. La conosce solo il proprietario | ambiente del proprietario, secret GitHub | mancante |
| `GEMINI_API_KEY` | funzioni AI (`server/aiAssist.ts`) | `.env` locale, secret del Worker | da verificare |
| `PI_API_KEY` | API Pi Network | `.env` locale, secret del Worker | da verificare |
| `PI_WALLET_SEED` | seed del wallet Pi. Mai in chiaro nel repository | solo secret del Worker | da verificare |
| `PI_WALLET_PUBLIC_KEY` | chiave pubblica del wallet | `.env` locale | da verificare |
| `VITE_GOOGLE_MAPS_API_KEY` | mappe | `.env` locale, build | da verificare |
| `VITE_MAPILLARY_ACCESS_TOKEN` | foto immersive | `.env` locale, build | da verificare |
| `WINDY_WEBCAMS_API_KEY` | webcam meteo | `.env` locale, secret del Worker | da verificare |
| `TOMTOM_API_KEY` | traffico | `.env` locale, secret del Worker | da verificare |
| `TRANSITLAND_API_KEY` | trasporti | `.env` locale, secret del Worker | da verificare |
| `GROQ_API_KEY` | AI veloce | `.env` locale, secret del Worker | da verificare |
| `PRICE_LOCK_HMAC_SECRET` | firma del Price Lock | secret del Worker | da verificare |
| `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` | database | secret del Worker | da verificare |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | cache e idempotenza | secret del Worker | da verificare |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_UPLOAD_PRESET` | upload immagini | configurazione pubblica | da verificare |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | accesso Firestore lato server | solo secret del Worker | da verificare |
| `FIREBASE_WEB_API_KEY` | lettura della collezione pubblica `shops` per la pagina negozio e il QR. Chiave web pubblica, non è un'autorizzazione | secret o variabile del Worker | da verificare |
| `TURN_URL` | indirizzi del relay TURN separati da virgola, es. `turn:host:3478?transport=udp,turn:host:3478?transport=tcp` | secret del Worker | mancante |
| `TURN_USERNAME` | utente del relay TURN, letto solo da `/api/rtc/ice` | secret del Worker | mancante |
| `TURN_CREDENTIAL` | credenziale del relay TURN, mai nel bundle del browser | secret del Worker | mancante |
| `APP_URL` | dominio definitivo usato negli indirizzi delle pagine negozio e dentro i QR. Se assente si usa l'origine della richiesta | variabile del Worker | consigliata |

Comando: `npm run chiavi` mostra la stessa tabella con ✅ per le chiavi presenti e ❌ per quelle mancanti.
