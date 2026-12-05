import { vaultGet, vaultSet, vaultRemove } from '@/lib/vaultStorage';
// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
/**
 * TESTNET ENGINE - HAVE2WANT
 * Modulo consolidato per la gestione del Flat DB, calcolo geospaziale Haversine,
 * caching immagini, categorizzazione automatica (>10 prodotti) e Intent Classification 18+ compliant.
 */

import { buildApiUrl } from './apiConfig';
import { findCountryByNameOrCode, isValidCoord, WORLD_COUNTRIES } from './worldAtlas';
const _origFetch = (globalThis as any).fetch;
async function safeFetch(input: any, init?: any) {
  try {
    return await _origFetch(input, init);
  } catch (err) {
    console.error("fetch error:", err);
    throw err;
  }
}

export interface TechnicalSpecs {
  anno?: string;
  chilometraggio?: string;
  alimentazione?: string;
  [key: string]: string | undefined;
}

export interface ProductLocation {
  store_name?: string;
  latitude: number;
  longitude: number;
}

export interface FlatProduct {
  product_id: string;
  product_name: string;
  current_category: string;
  is_18_plus: boolean;
  technical_specs: TechnicalSpecs;
  location: ProductLocation;
  image_url: string | null;
}

export interface ProcessedProduct {
  id: string;
  name: string;
  category: string;
  is_18_plus: boolean;
  specs: TechnicalSpecs;
  image: string;
  distance_km: number;
  location_name?: string;
}

export interface IntentResult {
  matched: boolean;
  product?: ProcessedProduct;
  text_response: string;
  intent_type: "product_lookup" | "catalog_list" | "general_query" | 
    "navigate_city" | "navigate_weather" | "navigate_emergency" | "navigate_ads" | 
    "navigate_km0" | "navigate_marketplace" | "navigate_chat" | "navigate_profile" |
    "navigate_defiance" | "navigate_vetrina_pin" | "navigate_actionflow" | "navigate_market_esterni";
  // Dati opzionali per navigazione
  targetCoords?: { lat: number; lng: number };
  targetCountry?: string;
  targetPageIndex?: number;
  verticalLevel?: 0 | 1 | 2;
}

// 1. FLAT DATABASE INIZIALE (Persistenza supportata tramite LocalStorage)
export const INITIAL_FLAT_DATABASE: FlatProduct[] = [
  {
    product_id: "TXT-001",
    product_name: "BMW X5",
    current_category: "Varie",
    is_18_plus: true,
    technical_specs: {
      anno: "2023",
      chilometraggio: "45.000 km",
      alimentazione: "Diesel",
    },
    location: {
      store_name: "Concessionario Nord",
      latitude: 45.4642,
      longitude: 9.19,
    },
    image_url: "https://images.unsplash.com/photo-1555215695-3004980ad54e?w=800&auto=format&fit=crop&q=80",
  },
  {
    product_id: "TXT-002",
    product_name: "Audi Q5",
    current_category: "Varie",
    is_18_plus: false,
    technical_specs: {
      anno: "2022",
      chilometraggio: "30.000 km",
      alimentazione: "Ibrida",
    },
    location: {
      store_name: "Autosalone Ovest",
      latitude: 45.0703,
      longitude: 7.6869,
    },
    image_url: "https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=800&auto=format&fit=crop&q=80",
  },
];

const STORAGE_PREF_NAME = "h2w_testnet_flat_db";

export function loadFlatDatabase(): FlatProduct[] {
  try {
    const raw = vaultGet(STORAGE_PREF_NAME);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    // fallback
  }
  return INITIAL_FLAT_DATABASE;
}

export function saveFlatDatabase(db: FlatProduct[]): void {
  try {
    vaultSet(STORAGE_PREF_NAME, JSON.stringify(db));
  } catch (e) {
    // localstorage fail-safe
  }
}

// 2. CALCOLO GEOMETRICO DELLA DISTANZA (Formula di Haversine)
export function calculateProximity(
  userLat: number,
  userLng: number,
  partnerLat: number,
  partnerLng: number
): number {
  const R = 6371.0; // Raggio medio della Terra in km
  const toRad = (v: number) => (v * Math.PI) / 180.0;

  const lat1 = toRad(userLat);
  const lon1 = toRad(userLng);
  const lat2 = toRad(partnerLat);
  const lon2 = toRad(partnerLng);

  const dlon = lon2 - lon1;
  const dlat = lat2 - lat1;

  const a =
    Math.sin(dlat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dlon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

// 3. PERSISTENZA IMMAGINI (Cache) & AGGIUNTA PRODOTTI
export function saveImageToCache(productId: string, imageUrl: string): boolean {
  const db = loadFlatDatabase();
  let found = false;
  for (const item of db) {
    if (item.product_id === productId) {
      item.image_url = imageUrl;
      found = true;
      break;
    }
  }
  if (found) {
    saveFlatDatabase(db);
  }
  return found;
}

export function addFlatProduct(product: Omit<FlatProduct, "product_id"> & { product_id?: string }): FlatProduct {
  const db = loadFlatDatabase();
  const nextNum = db.length + 1;
  const newId = product.product_id || `TXT-${String(nextNum).padStart(3, "0")}`;
  const newProduct: FlatProduct = {
    ...product,
    product_id: newId,
    current_category: product.current_category || "Varie",
    is_18_plus: Boolean(product.is_18_plus),
    image_url: product.image_url || null,
  };
  db.push(newProduct);
  checkAndCreateCategory(db);
  saveFlatDatabase(db);
  return newProduct;
}

// 4. AUTOMATIC CATEGORIZATION TRIGGER (> 10 Prodotti per brand)
export function checkAndCreateCategory(
  database: FlatProduct[],
  threshold = 10
): boolean {
  const counts: Record<string, number> = {};
  for (const item of database) {
    if (item.current_category === "Varie") {
      const brand = item.product_name.split(" ")[0];
      counts[brand] = (counts[brand] || 0) + 1;
    }
  }

  let modified = false;
  for (const [brand, count] of Object.entries(counts)) {
    if (count > threshold) {
      const newCat = `Categoria ${brand}`;
      for (const item of database) {
        if (item.product_name.startsWith(brand)) {
          item.current_category = newCat;
          modified = true;
        }
      }
    }
  }

  if (modified) {
    saveFlatDatabase(database);
  }
  return modified;
}

// 5. PROCESS REQUEST & ENRICHMENT
export function processTestnetRequest(
  userLat: number,
  userLng: number
): ProcessedProduct[] {
  const db = loadFlatDatabase();
  checkAndCreateCategory(db);

  return db.map((p) => {
    const distance = calculateProximity(
      userLat,
      userLng,
      p.location.latitude,
      p.location.longitude
    );

    return {
      id: p.product_id,
      name: p.product_name,
      category: p.current_category,
      is_18_plus: p.is_18_plus,
      specs: p.technical_specs,
      image: p.image_url || "https://images.unsplash.com/photo-1555215695-3004980ad54e?w=800&auto=format&fit=crop&q=80",
      distance_km: distance,
      location_name: p.location.store_name,
    };
  });
}

// 6. INTENT CLASSIFICATION & NATURAL TEXT FORMATTING
export function classifyIntent(
  userText: string,
  userLat: number,
  userLng: number
): IntentResult {
  const enriched = processTestnetRequest(userLat, userLng);
  const normalized = userText.toLowerCase().trim();

  // Ricerca entità specifica nel catalogo
  for (const prod of enriched) {
    const nameLower = prod.name.toLowerCase();
    const parts = nameLower.split(" ");
    const isMatched =
      normalized.includes(nameLower) ||
      parts.some((part) => part.length > 1 && normalized.includes(part)) ||
      normalized.includes(prod.id.toLowerCase());

    if (isMatched) {
      // Regola tassativa 3: Per i prodotti is_18_plus: true, mantenere un tono puramente informativo e descrittivo, zero incitamento.
      if (prod.is_18_plus) {
        const specSummary = Object.entries(prod.specs)
          .map(([k, v]) => `${k.charAt(0).toUpperCase() + k.slice(1)}: ${v}`)
          .join(" | ");

        const textResponse =
          `Scheda Tecnica Informativa: ${prod.name} (ID: ${prod.id}).\n` +
          `Categoria: ${prod.category}.\n` +
          `Specifiche registrate: ${specSummary}.\n` +
          `Ubicazione: ${prod.location_name || "Punto Partner"}. Il prodotto si trova a ${prod.distance_km} km da te.\n` +
          `Nota di sistema: Elemento soggetto a classificazione tecnica 18+. Informazione fornita a carattere puramente documentale.`;

        return {
          matched: true,
          product: prod,
          text_response: textResponse,
          intent_type: "product_lookup",
        };
      } else {
        const specSummary = Object.entries(prod.specs)
          .map(([k, v]) => `${k.charAt(0).toUpperCase() + k.slice(1)}: ${v}`)
          .join(" | ");

        const textResponse =
          `Trovato veicolo nel catalogo: ${prod.name} (ID: ${prod.id}).\n` +
          `Specifiche: ${specSummary}.\n` +
          `Ubicazione: ${prod.location_name || "Punto Partner"}. Il prodotto si trova a ${prod.distance_km} km da te.`;

        return {
          matched: true,
          product: prod,
          text_response: textResponse,
          intent_type: "product_lookup",
        };
      }
    }
  }

  // --- NUOVI INTENT: Navigazione pagine/funzioni ---
  
  // 1. Naviga a città/luogo: "portami a Roma", "cerca a Milano", "vai a Parigi", "mostra Londra"
  const cityMatch = normalized.match(/(?:portami|vai|cerca|mostra|apri|naviga)\s+(?:a|in|su)\s+([a-zàèéìòù\s]+)/i);
  if (cityMatch) {
    const cityName = cityMatch[1].trim();
    // Cerca il paese/coordinate per la città
    const matchedCountry = findCountryByNameOrCode(cityName);
    if (matchedCountry && isValidCoord(matchedCountry.lat, matchedCountry.lng)) {
      return {
        matched: true,
        text_response: `Porto la mappa su ${matchedCountry.name} (${matchedCountry.capital || 'area principale'}). Coordinate: ${matchedCountry.lat.toFixed(4)}, ${matchedCountry.lng.toFixed(4)}.`,
        intent_type: "navigate_city",
        targetCoords: { lat: matchedCountry.lat, lng: matchedCountry.lng },
        targetCountry: matchedCountry.code,
        targetPageIndex: 5, // Home page index
        verticalLevel: 1,   // Mappa 3D
      };
    }
    // Fallback: prova a cercare nei paesi del mondo
    return {
      matched: true,
      text_response: `Cerco "${cityName}"... Usa il selettore nazione o tocca un punto sul globo per località non nel database.`,
      intent_type: "general_query",
    };
  }

  // 2. Meteo: "meteo", "tempo", "previsioni", "pioggia", "sole", "temperatura"
  if (
    normalized.includes("meteo") ||
    normalized.includes("tempo") ||
    normalized.includes("previsioni") ||
    normalized.includes("pioggia") ||
    normalized.includes("sole") ||
    normalized.includes("temperatura") ||
    normalized.includes("weather")
  ) {
    return {
      matched: true,
      text_response: `Apro le previsioni meteo live (Open-Meteo ECMWF/NOAA) per la tua area. Swipe su dal Globo o tocca Meteo nel menu.`,
      intent_type: "navigate_weather",
      targetPageIndex: 5,
      verticalLevel: 2, // Meteo
    };
  }

  // 3. Emergenze/Soccorso: "emergenza", "soccorso", "aiuto", "112", "polizia", "ambulanza", "vigili fuoco"
  if (
    normalized.includes("emergenza") ||
    normalized.includes("soccorso") ||
    normalized.includes("aiuto") ||
    normalized.includes("112") ||
    normalized.includes("polizia") ||
    normalized.includes("ambulanza") ||
    normalized.includes("vigili") ||
    normalized.includes("fuoco") ||
    normalized.includes("emergenze")
  ) {
    return {
      matched: true,
      text_response: `Apro la sezione Soccorso con numeri emergenza mondiali (112 UE, 911 US, ecc.) e presidi civici. Tocca Soccorso nel menu (pagina 0).`,
      intent_type: "navigate_emergency",
      targetPageIndex: 0, // Soccorso page
      verticalLevel: 0,
    };
  }

  // 4. Pubblicità/Creazione: "pubblicità", "pubblicita", "crea annuncio", "crea spot", "sponsorizza", "vetrina"
  if (
    normalized.includes("pubblicità") ||
    normalized.includes("pubblicita") ||
    normalized.includes("crea annuncio") ||
    normalized.includes("crea spot") ||
    normalized.includes("sponsorizza") ||
    normalized.includes("vetrina") ||
    normalized.includes("creatore pubblicità") ||
    normalized.includes("creatore pubblicita")
  ) {
    return {
      matched: true,
      text_response: `Apro il Creatore Pubblicità (pagina 2) per creare spot, banner e volantini con AI. Include 1 spot rewarded per esportazione.`,
      intent_type: "navigate_ads",
      targetPageIndex: 2, // Pubblicita page
      verticalLevel: 0,
    };
  }

  // 5. KM 0: "km 0", "km0", "produttori locali", "filiera corta", "agricoltura", "macelleria", "ittico"
  if (
    normalized.includes("km 0") ||
    normalized.includes("km0") ||
    normalized.includes("produttori locali") ||
    normalized.includes("filiera corta") ||
    normalized.includes("agricoltura") ||
    normalized.includes("macelleria") ||
    normalized.includes("ittico") ||
    normalized.includes("botteghe")
  ) {
    return {
      matched: true,
      text_response: `Apro la pagina KM 0 (pagina 8) per produttori locali, agricoltura, macelleria e ittico a filiera corta.`,
      intent_type: "navigate_km0",
      targetPageIndex: 8, // KM0 page
      verticalLevel: 0,
    };
  }

  // 6. Marketplace: "marketplace", "mercato", "annunci", "compra", "vendo", "baratto", "scambio"
  if (
    normalized.includes("marketplace") ||
    normalized.includes("mercato") ||
    normalized.includes("annunci") ||
    normalized.includes("compra") ||
    normalized.includes("vendo") ||
    normalized.includes("baratto") ||
    normalized.includes("scambio") ||
    normalized.includes("bacheca")
  ) {
    return {
      matched: true,
      text_response: `Apro il Marketplace Interno (pagina 6) per annunci, baratto, lavoro e punti sicuri con filtro prossimità.`,
      intent_type: "navigate_marketplace",
      targetPageIndex: 6, // Marketplace page
      verticalLevel: 0,
    };
  }

  // 7. Chat: "chat", "messaggio", "messaggi", "videochat", "chiamata", "chiacchiera"
  if (
    normalized.includes("chat") ||
    normalized.includes("messaggio") ||
    normalized.includes("messaggi") ||
    normalized.includes("videochat") ||
    normalized.includes("chiamata") ||
    normalized.includes("chiacchiera") ||
    normalized.includes("scrivi")
  ) {
    return {
      matched: true,
      text_response: `Apro Chat & Videochat (pagina 4) per messaggistica privata, note vocali e videochiamate P2P.`,
      intent_type: "navigate_chat",
      targetPageIndex: 4, // Chat page
      verticalLevel: 0,
    };
  }

  // 8. Profilo: "profilo", "wallet", "portafoglio", "impostazioni", "account", "pioneer"
  if (
    normalized.includes("profilo") ||
    normalized.includes("wallet") ||
    normalized.includes("portafoglio") ||
    normalized.includes("impostazioni") ||
    normalized.includes("account") ||
    normalized.includes("pioneer")
  ) {
    return {
      matched: true,
      text_response: `Apro Profilo & Wallet (pagina 10) per Pi Studio Hub, impostazioni, modalità discreta e salvataggio città.`,
      intent_type: "navigate_profile",
      targetPageIndex: 10, // Profilo page
      verticalLevel: 0,
    };
  }

  // 9. Defiance Pulse: "defiance", "video creator", "crea video", "musica", "autopromozione"
  if (
    normalized.includes("defiance") ||
    normalized.includes("video creator") ||
    normalized.includes("crea video") ||
    normalized.includes("autopromozione") ||
    normalized.includes("musica") ||
    normalized.includes("creator hub")
  ) {
    return {
      matched: true,
      text_response: `Apro Defiance Pulse (pagina 3) per creazione video, musica e autopromozione creator. Include Video Creator con 2 spot rewarded per rendering.`,
      intent_type: "navigate_defiance",
      targetPageIndex: 3, // Defiance page
      verticalLevel: 0,
    };
  }

  // 10. Visualizzazione PIN/Pubblicità: "pin", "vetrina pin", "pubblicità globo", "pin globo", "orbital"
  if (
    normalized.includes(" pin ") ||
    normalized.startsWith("pin ") ||
    normalized.endsWith(" pin") ||
    normalized.includes("vetrina pin") ||
    normalized.includes("pubblicità globo") ||
    normalized.includes("pubblicita globo") ||
    normalized.includes("orbital") ||
    normalized.includes("satelliti")
  ) {
    return {
      matched: true,
      text_response: `Apro Visualizzazione Pubblicità & PIN (pagina 1) per satelliti CREATOR_ADS, banner territoriali e vetrina PIN attivi sul globo.`,
      intent_type: "navigate_vetrina_pin",
      targetPageIndex: 1, // VetrinaPin page
      verticalLevel: 0,
    };
  }

  // 11. ActionFlow: "actionflow", "missioni", "airdrop", "task", "guadagna"
  if (
    normalized.includes("actionflow") ||
    normalized.includes("missioni") ||
    normalized.includes("airdrop") ||
    normalized.includes("task ") ||
    normalized.includes("guadagna")
  ) {
    return {
      matched: true,
      text_response: `Apro ActionFlow Hub (pagina 9) per missioni giornaliere, airdrop verificati e app esterne ecosystem. 1 spot rewarded per avvio missione.`,
      intent_type: "navigate_actionflow",
      targetPageIndex: 9, // ActionFlow page
      verticalLevel: 0,
    };
  }

  // 12. Market Esterni: "market esterni", "marketplace esterno", "card", "gift card", "affiliazione"
  if (
    normalized.includes("market esterni") ||
    normalized.includes("marketplace esterno") ||
    normalized.includes("card ") ||
    normalized.includes("gift card") ||
    normalized.includes("affiliazione")
  ) {
    return {
      matched: true,
      text_response: `Apro Marketplace Territorio & Card (pagina 7) per marketplace globali filtrati per paese, partner convenzionati e card prepagate.`,
      intent_type: "navigate_market_esterni",
      targetPageIndex: 7, // MarketEsterni page
      verticalLevel: 0,
    };
  }

  // Se l'utente chiede un elenco o una ricerca generale
  if (
    normalized.includes("tutti") ||
    normalized.includes("catalogo") ||
    normalized.includes("auto") ||
    normalized.includes("macchine") ||
    normalized.includes("veicoli") ||
    normalized.includes("disponibili")
  ) {
    const listLines = enriched.map((p) => {
      const badge18 = p.is_18_plus ? " [18+ Informativo]" : "";
      return `• ${p.name} (ID: ${p.id}) - Distanza: ${p.distance_km} km da te - ${p.category}${badge18}`;
    });

    return {
      matched: true,
      text_response: `Nel catalogo Flat DB sono presenti i seguenti elementi:\n${listLines.join("\n")}`,
      intent_type: "catalog_list",
    };
  }

  return {
    matched: false,
    text_response: `Nessuna entità specifica identificata per "${userText}". Puoi chiedere: "portami a Roma", "meteo", "emergenza", "pubblicità", "km 0", "marketplace", "chat", "profilo", "defiance", "pin", "actionflow", "market esterni", oppure cercare veicoli come "BMW X5".`,
    intent_type: "general_query",
  };
}

// 7. ASYNC API CLIENT FOR FLASK REST ENDPOINTS (/api/testnet/query, /api/testnet/publish)
export async function queryTestnetApi(
  queryText: string,
  userLat: number,
  userLng: number
): Promise<ProcessedProduct[]> {
  try {
    const res = await safeFetch(buildApiUrl('/api/testnet/query'), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        q: queryText,
        user_lat: userLat,
        user_lng: userLng,
      }),
    });
    if (res.ok) {
      const payload = await res.json().catch(() => null);
      // Accetta sia un array diretto sia payload?.data
      if (Array.isArray(payload)) return payload as ProcessedProduct[];
      if (payload && Array.isArray(payload.data)) return payload.data as ProcessedProduct[];
    }
  } catch (e) {
    // Flask backend offline o in dev statico -> usa engine locale
  }
  return processTestnetRequest(userLat, userLng);
}

export async function publishProductApi(data: {
  product_name: string;
  specs_anno: string;
  user_lat: number;
  user_lng: number;
  is_18_plus: boolean;
  imageFile?: File | null;
  imageUrl?: string | null;
}): Promise<{ status: string; product_id: string; image_url?: string | null }> {
  // Prova prima la chiamata HTTP multipart su Flask /api/testnet/publish
  try {
    const formData = new FormData();
    formData.append("product_name", data.product_name);
    formData.append("specs_anno", data.specs_anno);
    formData.append("user_lat", String(data.user_lat));
    formData.append("user_lng", String(data.user_lng));
    formData.append("is_18_plus", String(data.is_18_plus));
    if (data.imageFile) {
      formData.append("image", data.imageFile);
    }
    if (data.imageUrl) {
      formData.append("image_url", data.imageUrl);
    }

    const res = await safeFetch(buildApiUrl('/api/testnet/publish'), {
      method: "POST",
      body: formData,
    });
    if (res.ok) {
      const json = await res.json().catch(() => null);
      if (json && json.success !== false && json.product_id) {
        return json;
      }
    }
  } catch (e) {
    // Fallback locale
  }

  // Fallback se Flask non è in ascolto
  const newProd = addFlatProduct({
    product_name: data.product_name,
    current_category: "Varie",
    is_18_plus: data.is_18_plus,
    technical_specs: { anno: data.specs_anno },
    location: {
      latitude: data.user_lat,
      longitude: data.user_lng,
    },
    image_url: data.imageUrl || null,
  });

  return {
    status: "success",
    product_id: newProd.product_id,
    image_url: newProd.image_url,
  };
}

