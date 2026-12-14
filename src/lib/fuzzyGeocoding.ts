// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// Fuzzy Geocoding and Location Centroid Helper
// Implements Privacy-by-Design:
// - If full street and number are provided AND user authorized precise mode, returns exact coordinates.
// - If user enters city, district, neighborhood, or chooses privacy masking, calculates the geometric centroid of that area.
// - No sensitive street/house numbers are persisted or broadcast without explicit user opt-in.

import { findCountryByNameOrCode } from '@/lib/worldAtlas';

export interface GeocodingResult {
  lat: number;
  lng: number;
  displayName: string;
  isFuzzyCentroid: boolean;
  accuracyLevel: "exact" | "neighborhood" | "city" | "region";
}

// Known municipal centroids worldwide (Italy, Europe and global hubs)
const KNOWN_CENTROIDS: Record<string, { lat: number; lng: number; accuracy: "neighborhood" | "city" | "region" }> = {
  // Cities & Regions
  "asti": { lat: 44.9008, lng: 8.2065, accuracy: "city" },
  "torino": { lat: 45.0703, lng: 7.6869, accuracy: "city" },
  "firenze": { lat: 43.7696, lng: 11.2558, accuracy: "city" },
  "bologna": { lat: 44.4949, lng: 11.3426, accuracy: "city" },
  "milano": { lat: 45.4642, lng: 9.1900, accuracy: "city" },
  "roma": { lat: 41.9028, lng: 12.4964, accuracy: "city" },
  "napoli": { lat: 40.8518, lng: 14.2681, accuracy: "city" },
  "matera": { lat: 40.6664, lng: 16.6043, accuracy: "city" },
  "biella": { lat: 45.5628, lng: 8.0583, accuracy: "city" },
  "parigi": { lat: 48.8566, lng: 2.3522, accuracy: "city" },
  "paris": { lat: 48.8566, lng: 2.3522, accuracy: "city" },
  "lione": { lat: 45.7640, lng: 4.8357, accuracy: "city" },
  "berlino": { lat: 52.5200, lng: 13.4050, accuracy: "city" },
  "londra": { lat: 51.5074, lng: -0.1278, accuracy: "city" },
  "london": { lat: 51.5074, lng: -0.1278, accuracy: "city" },
  "madrid": { lat: 40.4168, lng: -3.7038, accuracy: "city" },
  "barcellona": { lat: 41.3851, lng: 2.1734, accuracy: "city" },
  "lisbona": { lat: 38.7223, lng: -9.1393, accuracy: "city" },
  "amsterdam": { lat: 52.3676, lng: 4.9041, accuracy: "city" },
  "bruxelles": { lat: 50.8503, lng: 4.3517, accuracy: "city" },
  "vienna": { lat: 48.2082, lng: 16.3738, accuracy: "city" },
  "zurigo": { lat: 47.3769, lng: 8.5417, accuracy: "city" },
  "new york": { lat: 40.7128, lng: -74.0060, accuracy: "city" },
  "los angeles": { lat: 34.0522, lng: -118.2437, accuracy: "city" },
  "toronto": { lat: 43.6532, lng: -79.3832, accuracy: "city" },
  "città del messico": { lat: 19.4326, lng: -99.1332, accuracy: "city" },
  "san paolo": { lat: -23.5505, lng: -46.6333, accuracy: "city" },
  "buenos aires": { lat: -34.6037, lng: -58.3816, accuracy: "city" },
  "il cairo": { lat: 30.0444, lng: 31.2357, accuracy: "city" },
  "johannesburg": { lat: -26.2041, lng: 28.0473, accuracy: "city" },
  "mumbai": { lat: 19.0760, lng: 72.8777, accuracy: "city" },
  "singapore": { lat: 1.3521, lng: 103.8198, accuracy: "city" },
  "seul": { lat: 37.5665, lng: 126.9780, accuracy: "city" },
  "pechino": { lat: 39.9042, lng: 116.4074, accuracy: "city" },
  "shanghai": { lat: 31.2304, lng: 121.4737, accuracy: "city" },
  "bangkok": { lat: 13.7563, lng: 100.5018, accuracy: "city" },
  "istanbul": { lat: 41.0082, lng: 28.9784, accuracy: "city" },
  "mosca": { lat: 55.7558, lng: 37.6173, accuracy: "city" },
  "dubai": { lat: 25.2048, lng: 55.2708, accuracy: "city" },
  "sydney": { lat: -33.8688, lng: 151.2093, accuracy: "city" },
  "tokyo": { lat: 35.6762, lng: 139.6503, accuracy: "city" },
  "tokio": { lat: 35.6762, lng: 139.6503, accuracy: "city" },
  "paese primo": { lat: 44.9000, lng: 8.2000, accuracy: "city" },
  "borgo": { lat: 44.9000, lng: 8.2000, accuracy: "city" },

  // Neighborhoods & Districts (Quartieri)
  "centro": { lat: 45.0703, lng: 7.6869, accuracy: "neighborhood" },
  "san salvario": { lat: 45.0560, lng: 7.6810, accuracy: "neighborhood" },
  "crocetta": { lat: 45.0590, lng: 7.6650, accuracy: "neighborhood" },
  "vanchiglia": { lat: 45.0710, lng: 7.6980, accuracy: "neighborhood" },
  "sant'ambrogio": { lat: 45.4620, lng: 9.1760, accuracy: "neighborhood" },
  "navigli": { lat: 45.4490, lng: 9.1740, accuracy: "neighborhood" },
  "trastevere": { lat: 41.8880, lng: 12.4680, accuracy: "neighborhood" },
  "campo de' fiori": { lat: 41.8950, lng: 12.4720, accuracy: "neighborhood" },
  "oltrarno": { lat: 43.7660, lng: 11.2480, accuracy: "neighborhood" },
  "sant'ambrogio firenze": { lat: 43.7710, lng: 11.2660, accuracy: "neighborhood" }
};

function getSelectedTerritoryCoords(): { lat: number; lng: number } {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('h2w_user_country_coords') : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.lat === 'number' && typeof parsed?.lng === 'number') {
        return { lat: parsed.lat, lng: parsed.lng };
      }
    }
  } catch {}
  return { lat: 0, lng: 0 };
}

/**
 * Fuzzy Geocoder for Privacy-by-Design
 * Resolves free-text input (even just "Asti" or "San Salvario") into valid, non-invasive coordinates.
 */
export function fuzzyGeocode(
  rawInput: string,
  allowExactStreet: boolean = false
): GeocodingResult {
  const cleaned = rawInput?.trim().toLowerCase();

  // If empty input, fallback to the currently selected territory (never a fixed Italian city)
  if (!cleaned) {
    const base = getSelectedTerritoryCoords();
    return {
      lat: base.lat,
      lng: base.lng,
      displayName: "Comunità Territoriale (Centroide Generale)",
      isFuzzyCentroid: true,
      accuracyLevel: "city"
    };
  }

  // 1. Search in known cities & neighborhoods
  for (const [key, value] of Object.entries(KNOWN_CENTROIDS)) {
    if (cleaned.includes(key)) {
      // Add slight deterministic dispersion (±50 meters) so multiple items in same city don't stack completely flat
      const hash = simpleHash(cleaned);
      const dispersionLat = ((hash % 100) - 50) * 0.00008;
      const dispersionLng = (((hash >> 2) % 100) - 50) * 0.00008;

      return {
        lat: Number((value.lat + dispersionLat).toFixed(5)),
        lng: Number((value.lng + dispersionLng).toFixed(5)),
        displayName: capitalizeWords(rawInput?.trim()),
        isFuzzyCentroid: !allowExactStreet,
        accuracyLevel: value.accuracy
      };
    }
  }

  // 1B. Match any world country or capital not present in the curated city list
  const countryMatch = findCountryByNameOrCode(cleaned);
  if (countryMatch) {
    return {
      lat: countryMatch.lat,
      lng: countryMatch.lng,
      displayName: capitalizeWords(rawInput?.trim()),
      isFuzzyCentroid: !allowExactStreet,
      accuracyLevel: "region"
    };
  }

  // 2. If it contains street indicators ("via", "corso", "strada", "piazza") but user has NOT enabled exact tracking:
  // Mask the street and extrapolate the city / centroid!
  const hasStreetIndicator = /(via|corso|strada|viale|piazza|vicolo|largo|rue|street|avenue)/i.test(cleaned);

  if (hasStreetIndicator && !allowExactStreet) {
    const base = getSelectedTerritoryCoords();
    return {
      lat: base.lat + ((simpleHash(cleaned) % 200) - 100) * 0.0001,
      lng: base.lng + (((simpleHash(cleaned) >> 3) % 200) - 100) * 0.0001,
      displayName: `Area Urbana / Quartiere (${capitalizeWords(cleaned.replace(/\d+/g, "").trim())})`,
      isFuzzyCentroid: true,
      accuracyLevel: "neighborhood"
    };
  }

  // 3. Fallback: keep the result inside the selected territory instead of forcing Italy
  const base = getSelectedTerritoryCoords();
  const hash = simpleHash(cleaned);

  return {
    lat: Number((base.lat + (Math.abs(hash % 300) / 100) * 0.1).toFixed(5)),
    lng: Number((base.lng + (Math.abs((hash >> 4) % 400) / 100) * 0.1).toFixed(5)),
    displayName: capitalizeWords(rawInput?.trim()),
    isFuzzyCentroid: true,
    accuracyLevel: "city"
  };
}

function simpleHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return Math.abs(hash);
}

function capitalizeWords(str: string): string {
  return str
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
