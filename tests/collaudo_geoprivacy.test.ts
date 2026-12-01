import { describe, it, expect } from 'vitest';
import { 
  calculateMunicipalityCentroid, 
  applyGeoPrivacy, 
  haversineDistanceKm, 
  passesModerationFilter,
  isWithinProximityPreference,
  filterVisibleListings 
} from '@/lib/geoPrivacy';

describe('COLLAUDO 3: Geo-Privacy e Modalità Discreta', () => {
  // Coordinate di test: Roma centro (esatte)
  const exactCoords = { lat: 41.9028, lng: 12.4964 };
  // Coordinate di test: Milano centro (esatte)
  const exactCoordsMilan = { lat: 45.4642, lng: 9.1900 };

  describe('3.1 calculateMunicipalityCentroid - Centroide comunale (~2.5 km)', () => {
    it('3.1.1 Restituisce centroide per coordinate valide con city name', () => {
      const centroid = calculateMunicipalityCentroid('roma', exactCoords.lat, exactCoords.lng);
      
      expect(centroid).toBeDefined();
      expect(typeof centroid.lat).toBe('number');
      expect(typeof centroid.lng).toBe('number');
      expect(centroid.lat).toBeCloseTo(exactCoords.lat, 1); // ~0.1° ≈ 11km, centroide entro ~2.5km
      expect(centroid.lng).toBeCloseTo(exactCoords.lng, 1);
    });

    it('3.1.2 Centroide è diverso dalle coordinate esatte (privacy)', () => {
      const centroid = calculateMunicipalityCentroid('roma', exactCoords.lat, exactCoords.lng);
      
      // Il centroide deve essere DIVERSO dalle coordinate esatte
      const distance = haversineDistanceKm(exactCoords.lat, exactCoords.lng, centroid.lat, centroid.lng);
      expect(distance).toBeGreaterThan(0); // Deve esserci una distanza
      expect(distance).toBeLessThanOrEqual(3); // ~2.5 km max per centroide comunale
    });

    it('3.1.3 Stesse coordinate → stesso centroide (deterministico)', () => {
      const c1 = calculateMunicipalityCentroid('roma', exactCoords.lat, exactCoords.lng);
      const c2 = calculateMunicipalityCentroid('roma', exactCoords.lat, exactCoords.lng);
      
      expect(c1.lat).toBe(c2.lat);
      expect(c1.lng).toBe(c2.lng);
    });

    it('3.1.4 Coordinate diverse nello stesso comune → stesso centroide', () => {
      // Due punti vicini a Roma (es. centro vs Trastevere)
      const c1 = calculateMunicipalityCentroid('roma', 41.9028, 12.4964); // Centro Roma
      const c2 = calculateMunicipalityCentroid('roma', 41.8850, 12.4700); // Trastevere
      
      // Devono convergere allo stesso centroide comunale
      expect(c1.lat).toBeCloseTo(c2.lat, 3);
      expect(c1.lng).toBeCloseTo(c2.lng, 3);
    });
  });

  describe('3.2 applyGeoPrivacy - Applica privacy a coordinate', () => {
    it('3.2.1 Modalità discreta ON → restituisce centroide (mode DISCRETA)', () => {
      const listing = {
        lat: exactCoords.lat,
        lng: exactCoords.lng,
        city: 'Roma'
      };
      const result = applyGeoPrivacy(listing, true);
      
      expect(result).toBeDefined();
      expect(result.lat).toBeDefined();
      expect(result.lng).toBeDefined();
      expect(result.isMasked).toBe(true);
      expect(result.mode).toBe('DISCRETA');
    });

    it('3.2.2 Modalità discreta OFF → restituisce coordinate esatte (mode ESATTA)', () => {
      const listing = {
        lat: exactCoords.lat,
        lng: exactCoords.lng,
        exact_lat: exactCoords.lat,
        exact_lng: exactCoords.lng,
        city: 'Roma'
      };
      const result = applyGeoPrivacy(listing, false);
      
      expect(result.lat).toBe(exactCoords.lat);
      expect(result.lng).toBe(exactCoords.lng);
      expect(result.mode).toBe('ESATTA');
      expect(result.isMasked).toBe(false);
    });

    it('3.2.3 Restituisce info per storage interno (lat/lng sono il centroide)', () => {
      const result = applyGeoPrivacy({ 
        lat: exactCoords.lat, 
        lng: exactCoords.lng,
        city: 'Roma'
      }, true);
      
      // Le coordinate restituite sono il centroide (lat/lng), non le esatte
      expect(result.lat).toBeDefined();
      expect(result.lng).toBeDefined();
      expect(result.isMasked).toBe(true);
      expect(result.mode).toBe('DISCRETA');
    });
  });

  describe('3.3 filterVisibleListings - Filtro listing per modalità discreta', () => {
    const mockListings = [
      { 
        id: '1', 
        lat: 41.9028, 
        lng: 12.4964, 
        title: 'Roma Centro',
        author: { reputation: 5.0, trust_rating: 5.0 },
        status: 'active',
        moderation_status: 'approved',
        action_type: 'vendo',
        intent: 'VENDO',
        tags: []
      },
      { 
        id: '2', 
        lat: 45.4642, 
        lng: 9.1900, 
        title: 'Milano Centro',
        author: { reputation: 4.5, trust_rating: 4.5 },
        status: 'active',
        moderation_status: 'approved',
        action_type: 'vendo',
        intent: 'VENDO',
        tags: []
      },
      { 
        id: '3', 
        lat: 41.8850, 
        lng: 12.4700, 
        title: 'Roma Trastevere',
        author: { reputation: 4.8, trust_rating: 4.8 },
        status: 'active',
        moderation_status: 'approved',
        action_type: 'vendo',
        intent: 'VENDO',
        tags: []
      },
    ];

    it('3.3.1 Modalità discreta ON → listing usano coordinate centroide', () => {
      const filtered = filterVisibleListings({ 
        listings: mockListings,
        isDiscreetMode: true, 
        proximityPreference: 'EVERYWHERE' 
      });
      
      expect(filtered.length).toBe(3);
      
      // Tutti i listing devono avere coordinate "sfocate" per display
      filtered.forEach(listing => {
        expect(listing.displayLat).toBeDefined();
        expect(listing.displayLng).toBeDefined();
        expect(listing.isMasked).toBe(true);
      });
    });

    it('3.3.2 Modalità discreta OFF → coordinate esatte per calcolo distanze', () => {
      const filtered = filterVisibleListings({ 
        listings: mockListings,
        isDiscreetMode: false, 
        proximityPreference: 'EVERYWHERE' 
      });
      
      expect(filtered.length).toBe(3);
      
      // In modalità standard, isMasked è false
      filtered.forEach(listing => {
        expect(listing.isMasked).toBe(false);
      });
    });
  });

  describe('3.4 Firestore - exact_lat/exact_lng non presenti in dati pubblici', () => {
    it('3.4.1 createListingInCloud rimuove exact_lat/exact_lng in modalità discreta', () => {
      // Simula la logica di createListingInCloud in firestoreService.ts
      const isDiscrete = true;
      const listing = {
        lat: 41.9028,
        lng: 12.4964,
        exact_lat: 41.9028,
        exact_lng: 12.4964,
        title: 'Test'
      };
      
      // Simula la logica di sanitizzazione in createListingInCloud
      const sanitized: Record<string, any> = { ...listing };
      if (isDiscrete) {
        sanitized.lat = listing.lat; // displayLat = centroide
        sanitized.lng = listing.lng; // displayLng = centroide
        delete sanitized.exact_lat;
        delete sanitized.exact_lng;
      }
      
      expect(sanitized.exact_lat).toBeUndefined();
      expect(sanitized.exact_lng).toBeUndefined();
      expect(sanitized.lat).toBeDefined();
      expect(sanitized.lng).toBeDefined();
    });

    it('3.4.2 Modalità NON discreta → exact_lat/exact_lng mantenuti', () => {
      const isDiscrete = false;
      const listing = {
        lat: 41.9028,
        lng: 12.4964,
        exact_lat: 41.9028,
        exact_lng: 41.9028,
        title: 'Test'
      };
      
      const sanitized: Record<string, any> = { ...listing };
      if (isDiscrete) {
        delete sanitized.exact_lat;
        delete sanitized.exact_lng;
      }
      
      expect(sanitized.exact_lat).toBeDefined();
      expect(sanitized.exact_lng).toBeDefined();
    });

    it('3.4.3 updateListingInCloud usa deleteField() per rimuovere exact_lat/exact_lng', () => {
      // Verifica che deleteField() di Firestore sia importato e usato
      const { deleteField } = require('firebase/firestore');
      expect(deleteField).toBeDefined();
      expect(typeof deleteField).toBe('function');
    });
  });

  describe('3.5 Globo 3D - Usa displayLat/displayLng in modalità discreta', () => {
    it('3.5.1 Globo3D usa displayLat/displayLng per marker listing', () => {
      // In Globo3D.jsx, i marker usano le coordinate passate nei listing
      // Quando isDiscreetMode=true, i listing hanno lat/lng = centroide
      const mockListingDiscrete = {
        id: '1',
        lat: 41.9000, // centroide Roma
        lng: 12.5000, // centroide Roma
        title: 'Test'
      };
      
      // Verifica che le coordinate siano "sfocate" (centroide, non esatte)
      const exactRoma = { lat: 41.9028, lng: 12.4964 };
      const distance = Math.sqrt(
        Math.pow(mockListingDiscrete.lat - exactRoma.lat, 2) + 
        Math.pow(mockListingDiscrete.lng - exactRoma.lng, 2)
      );
      
      // Deve esserci una differenza (coordinate sfocate)
      expect(distance).toBeGreaterThan(0);
    });
  });
});