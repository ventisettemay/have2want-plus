import React, { useEffect, useState } from 'react';
import { Mic, Play, Volume2 } from 'lucide-react';
import { getAudioAdPlaylist, VoiceAd } from '@/lib/voiceAdService';
import VoiceAdCreatorModal from './VoiceAdCreatorModal';
import { AUDIO_AD_OPEN_EVENT } from './AudioAdOverlay';

export const AUDIO_AD_UPDATED_EVENT = 'h2w:audio-ad-updated';

interface AudioAdManagerProps {
  currentCity?: string;
  currentBusinessName?: string;
  countryCode?: string;
}

/**
 * Gestione della Pubblicità Audio (spot vocali AI) dentro la creazione AI.
 * La riproduzione non avviene qui: la sovrimpressione globale AudioAdOverlay
 * ascolta `h2w:open-audio-ad` e compare su qualunque pagina.
 * La musica da link esterno è un flusso separato e non entra in questa rotazione.
 */
export const AudioAdManager: React.FC<AudioAdManagerProps> = ({
  currentCity = '',
  currentBusinessName = '',
  countryCode,
}) => {
  const [playlist, setPlaylist] = useState<VoiceAd[]>(() => getAudioAdPlaylist());
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);

  useEffect(() => {
    const refresh = () => setPlaylist(getAudioAdPlaylist());
    window.addEventListener(AUDIO_AD_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(AUDIO_AD_UPDATED_EVENT, refresh);
  }, []);

  return (
    <section className="rounded-2xl bg-white/[0.04] border border-emerald-300/30 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2">
          <Mic className="w-4 h-4 text-emerald-300" />
          <span className="text-sm font-bold text-white">Pubblicità Audio · Spot AI</span>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
          {playlist.length} in rotazione
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setIsCreatorOpen(true)}
          className="min-h-[36px] px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#09120D] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Mic className="w-3.5 h-3.5" />
          <span>Crea Spot Audio</span>
        </button>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(AUDIO_AD_OPEN_EVENT))}
          className="min-h-[36px] px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/12 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Play className="w-3.5 h-3.5 text-emerald-300" />
          <span>Ascolta in sovrimpressione</span>
        </button>
      </div>

      {playlist.length > 0 && (
        <ul className="space-y-1.5">
          {playlist.slice(0, 3).map((spot) => (
            <li
              key={spot.id}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#161C27]/80 border border-white/10"
            >
              <Volume2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span className="text-xs text-white truncate">{spot.title}</span>
              <span className="ml-auto text-[10px] text-slate-400 shrink-0">{spot.durationLabel}</span>
            </li>
          ))}
        </ul>
      )}

      <p className="text-[11px] text-slate-400 leading-relaxed">
        Gli spot nascono dalla creazione AI e vanno in rotazione come Pubblicità Audio. La musica da
        link esterno resta un flusso separato e non viene mai riprodotta qui.
      </p>

      <VoiceAdCreatorModal
        isOpen={isCreatorOpen}
        onClose={() => {
          setIsCreatorOpen(false);
          setPlaylist(getAudioAdPlaylist());
          window.dispatchEvent(new Event(AUDIO_AD_UPDATED_EVENT));
        }}
        defaultCity={currentCity}
        defaultSellerName={currentBusinessName}
        countryCode={countryCode}
      />
    </section>
  );
};

export default AudioAdManager;
