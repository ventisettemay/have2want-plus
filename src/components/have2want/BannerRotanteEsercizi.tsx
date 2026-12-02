// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// Banner auto-scroll esercenti partner (4s per slide)
// Usa EtichettaEsercente primitivo

import React, { useEffect, useRef, useState } from 'react';
import { EtichettaEsercente } from './EtichettaEsercente';

export interface EsercenteBannerItem {
  id: string;
  name: string;
  type: 'bottega_artigiana' | 'bazar_usato' | 'emporio_bio' | 'ciclofficina' | 'libreria_saperi' | 'servizi_consulenza' | 'pescheria' | 'gelateria' | 'supermercato';
  acceptsPi: boolean;
  acceptsBarter: boolean;
  city: string;
  featuredOffer: string;
  rating: number;
  lat: number;
  lng: number;
  externalWebsiteUrl?: string;
}

interface BannerRotanteEserciziProps {
  esercenti: EsercenteBannerItem[];
  autoScrollInterval?: number;
  onEsercenteClick?: (esercente: EsercenteBannerItem) => void;
  className?: string;
  maxVisible?: number;
}

export function BannerRotanteEsercizi({
  esercenti,
  autoScrollInterval = 4000,
  onEsercenteClick,
  className = '',
  maxVisible = 5,
}: BannerRotanteEserciziProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const intervalRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (esercenti.length <= maxVisible) return;

    intervalRef.current = window.setInterval(() => {
      if (!isHovered) {
        setCurrentIndex((prev) => (prev + 1) % esercenti.length);
      }
    }, autoScrollInterval);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [esercenti.length, isHovered, autoScrollInterval, maxVisible]);

  const visibleEsercenti = esercenti.slice(currentIndex, currentIndex + maxVisible);

  if (esercenti.length === 0) return null;

  return (
    <div
      ref={containerRef}
      className={`overflow-hidden bg-gradient-to-r from-amber-900/20 to-amber-800/10 border border-amber-500/30 rounded-xl p-3 ${className}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      role="region"
      aria-label="Esercenti partner in evidenza"
    >
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xs font-black uppercase tracking-wider text-amber-400">Esercenti Partner</span>
        <EtichettaEsercente size="sm" acceptsPi={true} />
        {esercenti.length > maxVisible && (
          <span className="ml-auto text-[10px] text-amber-500/70 font-mono">
            {currentIndex + 1}–{Math.min(currentIndex + maxVisible, esercenti.length)} / {esercenti.length}
          </span>
        )}
      </div>

      <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-2" role="list">
        {visibleEsercenti.map((esercente) => (
          <div
            key={esercente.id}
            className="flex-shrink-0 w-[180px] bg-gray-900/50 border border-gray-700/50 rounded-lg p-3 transition-all hover:border-amber-500/50 hover:shadow-[0_0_15px_rgba(245,158,11,0.2)] cursor-pointer"
            onClick={() => onEsercenteClick?.(esercente)}
            role="listitem"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onEsercenteClick?.(esercente); } }}
          >
            <div className="flex items-center gap-2 mb-2">
              <span className="font-bold text-white text-sm truncate">{esercente.name}</span>
              <EtichettaEsercente size="xs" acceptsPi={esercente.acceptsPi} />
            </div>
            <div className="text-[11px] text-gray-400 mb-1">
              <span className="capitalize">{esercente.type.replace(/_/g, ' ')}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-gray-500 mb-2">
              <span>📍</span>
              <span className="truncate">{esercente.city}</span>
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="text-amber-400 font-mono">★ {esercente.rating.toFixed(1)}</span>
              {esercente.acceptsBarter && (
                <span className="px-1.5 py-0.5 bg-green-500/20 text-green-400 rounded text-[9px] font-medium">
                  Baratto
                </span>
              )}
            </div>
            <div className="mt-2 text-[10px] text-amber-300/80 line-clamp-1 font-medium">
              {esercente.featuredOffer}
            </div>
          </div>
        ))}
      </div>

      {esercenti.length > maxVisible && (
        <div className="flex justify-center gap-1 mt-2" role="tablist" aria-label="Navigazione esercenti">
          {Array.from({ length: Math.ceil(esercenti.length / maxVisible) }).map((_, i) => (
            <button
              key={i}
              className={`w-1.5 h-1.5 rounded-full transition-all ${
                i === Math.floor(currentIndex / maxVisible)
                  ? 'bg-amber-400 w-3 shadow-[0_0_8px_rgba(245,158,11,0.6)]'
                  : 'bg-gray-600/50 hover:bg-gray-400'
              }`}
              onClick={() => setCurrentIndex(i * maxVisible)}
              role="tab"
              aria-selected={i === Math.floor(currentIndex / maxVisible)}
              aria-label={`Gruppo esercenti ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default BannerRotanteEsercizi;