import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { getDefaultTerritoryCoordinates } from '@/lib/geoPrivacy';
import { isValidCoord } from '@/lib/worldAtlas';
import { classifyMerchantPin } from '@/lib/merchantPinClassifier';

const OSM_STYLE = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [{ id: 'osm-base', type: 'raster', source: 'osm' }],
};

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));

function listingVisual(item) {
  if (item?.isSchoolBook) return { color: '#f59e0b', glyph: '📖' };
  if (item?.intent === 'VENDO' || item?.action_type === 'vendo') return { color: '#10b981', glyph: '●' };
  if (item?.intent === 'BARATTO_SCAMBIO' || item?.action_type === 'baratto_scambio') return { color: '#f59e0b', glyph: '🔄' };
  if (item?.intent === 'ACQUISTO_CERCO' || item?.action_type === 'acquisto_cerco') return { color: '#0ea5e9', glyph: '🔍' };
  return { color: '#10b981', glyph: '●' };
}

function makePinElement({ color, glyph, size = 28 }) {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = glyph;
  el.style.cssText = [
    `width:${size}px`,
    `height:${size}px`,
    'border-radius:9999px',
    `background:${color}`,
    'border:2px solid #fff',
    `box-shadow:0 0 10px ${color}`,
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'font-size:13px',
    'line-height:1',
    'cursor:pointer',
    'padding:0',
  ].join(';');
  return el;
}

export default function MapLibreUrbanoView({
  centerLat = null,
  centerLng = null,
  annunci = [],
  sponsoredBusinesses = [],
  onSelectListing = () => {},
  onBazarSelect = () => {},
  activeRoute = null,
  gpsPosition = null,
  voiceNavigation = false,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const listingMarkersRef = useRef([]);
  const businessMarkersRef = useRef([]);
  const gpsMarkerRef = useRef(null);
  const speechRef = useRef(null);
  const [ready, setReady] = useState(false);

  const defaultTerritory = getDefaultTerritoryCoordinates();
  const hasExplicitCenter = isValidCoord(centerLat, centerLng);
  const effectiveLat = hasExplicitCenter ? centerLat : defaultTerritory.lat;
  const effectiveLng = hasExplicitCenter ? centerLng : defaultTerritory.lng;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OSM_STYLE,
      center: [effectiveLng, effectiveLat],
      zoom: hasExplicitCenter ? 14 : 1.7,
      pitch: hasExplicitCenter ? 45 : 0,
      bearing: hasExplicitCenter ? 15 : 0,
      antialias: true,
      attributionControl: true,
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
    map.on('load', () => setReady(true));

    return () => {
      listingMarkersRef.current.forEach((marker) => marker.remove());
      businessMarkersRef.current.forEach((marker) => marker.remove());
      gpsMarkerRef.current?.remove();
      listingMarkersRef.current = [];
      businessMarkersRef.current = [];
      gpsMarkerRef.current = null;
      if (speechRef.current && typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        speechRef.current = null;
      }
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
    // The map is created once; subsequent prop changes are handled by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.flyTo({
      center: [effectiveLng, effectiveLat],
      zoom: hasExplicitCenter ? 14 : 1.7,
      pitch: hasExplicitCenter ? 45 : 0,
      bearing: hasExplicitCenter ? 15 : 0,
      duration: 900,
    });
  }, [ready, effectiveLat, effectiveLng, hasExplicitCenter]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return undefined;

    listingMarkersRef.current.forEach((marker) => marker.remove());
    listingMarkersRef.current = [];

    annunci.filter((item) => isValidCoord(item?.lat, item?.lng)).forEach((item) => {
      const visual = listingVisual(item);
      const title = item.title || 'Annuncio';
      const price = item.price || (item.piPrice ? `${item.piPrice} π` : 'Scambio');
      const popup = new maplibregl.Popup({ offset: 18, closeButton: true }).setHTML(
        `<div style="min-width:150px;color:#0f172a"><strong>${escapeHtml(title)}</strong><div style="margin-top:4px;color:#059669;font-weight:700">${escapeHtml(price)}</div></div>`
      );
      const marker = new maplibregl.Marker({ element: makePinElement(visual), anchor: 'center' })
        .setLngLat([Number(item.lng), Number(item.lat)])
        .setPopup(popup)
        .addTo(map);
      marker.getElement().addEventListener('click', () => {
        onBazarSelect(item.raw || item);
        onSelectListing(item.raw || item);
      });
      listingMarkersRef.current.push(marker);
    });

    return () => {
      listingMarkersRef.current.forEach((marker) => marker.remove());
      listingMarkersRef.current = [];
    };
  }, [ready, annunci, onSelectListing, onBazarSelect]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return undefined;

    businessMarkersRef.current.forEach((marker) => marker.remove());
    businessMarkersRef.current = [];

    sponsoredBusinesses.filter((biz) => isValidCoord(biz?.lat, biz?.lng)).forEach((biz) => {
      const pin = classifyMerchantPin({
        piAccepted: biz.piAccepted ?? biz.acceptsPi,
        hasAd: biz.hasAd ?? biz.isAd,
        promo: biz.promo,
        adHeadline: biz.adHeadline,
        flyerUrl: biz.flyerUrl,
      });
      const popup = new maplibregl.Popup({ offset: 20, closeButton: true }).setHTML(
        `<div style="min-width:160px;color:#0f172a"><strong>${escapeHtml(biz.name || 'Attività')}</strong><div style="margin-top:4px;font-size:12px">${escapeHtml(biz.promo || biz.category || pin.label)}</div></div>`
      );
      const marker = new maplibregl.Marker({
        element: makePinElement({ color: pin.primaryColor, glyph: pin.centerIcon, size: 30 }),
        anchor: 'center',
      })
        .setLngLat([Number(biz.lng), Number(biz.lat)])
        .setPopup(popup)
        .addTo(map);
      marker.getElement().addEventListener('click', () => onBazarSelect(biz));
      businessMarkersRef.current.push(marker);
    });

    return () => {
      businessMarkersRef.current.forEach((marker) => marker.remove());
      businessMarkersRef.current = [];
    };
  }, [ready, sponsoredBusinesses, onBazarSelect]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    const sourceId = 'h2w-active-route';
    if (map.getLayer(sourceId)) map.removeLayer(sourceId);
    if (map.getSource(sourceId)) map.removeSource(sourceId);

    const coordinates = (activeRoute?.coordinates || [])
      .filter((coord) => Array.isArray(coord) && coord.length >= 2)
      .map((coord) => [Number(coord[0]), Number(coord[1])])
      .filter(([lng, lat]) => isValidCoord(lat, lng));

    if (coordinates.length >= 2) {
      map.addSource(sourceId, {
        type: 'geojson',
        data: {
          type: 'Feature',
          geometry: { type: 'LineString', coordinates },
          properties: {},
        },
      });
      map.addLayer({
        id: sourceId,
        type: 'line',
        source: sourceId,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#00ff66', 'line-width': 6, 'line-opacity': 0.9 },
      });
    }

    if (voiceNavigation && activeRoute?.destinationName && typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(
        `Percorso verso ${activeRoute.destinationName}: ${activeRoute.totalDistanceKm || 0} chilometri, ${activeRoute.totalDurationMinutes || 0} minuti stimati. ${activeRoute.steps?.[0]?.instruction || 'Procedi lungo il percorso'}.`
      );
      utterance.lang = navigator.language || 'en-US';
      utterance.rate = 0.9;
      speechRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    }
  }, [ready, activeRoute, voiceNavigation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return undefined;
    gpsMarkerRef.current?.remove();
    gpsMarkerRef.current = null;

    if (!isValidCoord(gpsPosition?.lat, gpsPosition?.lng)) return undefined;

    gpsMarkerRef.current = new maplibregl.Marker({
      element: makePinElement({ color: '#2563eb', glyph: '📍', size: 30 }),
      anchor: 'center',
    })
      .setLngLat([Number(gpsPosition.lng), Number(gpsPosition.lat)])
      .addTo(map);
    map.flyTo({ center: [Number(gpsPosition.lng), Number(gpsPosition.lat)], zoom: 15, duration: 900 });

    return () => {
      gpsMarkerRef.current?.remove();
      gpsMarkerRef.current = null;
    };
  }, [ready, gpsPosition]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full z-0 bg-[#0b1120] outline-none"
      aria-label="Mappa interattiva OpenStreetMap"
    />
  );
}
