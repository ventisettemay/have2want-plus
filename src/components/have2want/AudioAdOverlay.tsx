import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  SkipForward,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  VoiceAd,
  getAudioAdPlaylist,
  VoiceAdSynthesizer,
} from '@/lib/voiceAdService';

export const AUDIO_AD_OPEN_EVENT = 'h2w:open-audio-ad';
export const AUDIO_AD_TOGGLE_EVENT = 'h2w:toggle-audio-ad';

export const AudioAdOverlay: React.FC = () => {
  const [playlist, setPlaylist] = useState<VoiceAd[]>(() => getAudioAdPlaylist());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(true);

  const synthesizerRef = useRef<VoiceAdSynthesizer | null>(null);

  const currentItem = playlist[currentIndex] || playlist[0];

  const stopPlayback = () => {
    if (synthesizerRef.current) synthesizerRef.current.stop();
    setIsPlaying(false);
  };

  // Lo spot finisce: la sovrimpressione sparisce da sola.
  const playAd = (ad: VoiceAd | undefined) => {
    if (!ad || isMuted) return;
    if (!synthesizerRef.current) synthesizerRef.current = new VoiceAdSynthesizer();
    setIsPlaying(true);
    void Promise.resolve(
      synthesizerRef.current.speakPreview(ad.script, ad.tone, ad.bgMusic, () => {
        setIsPlaying(false);
      })
    ).catch(() => setIsPlaying(false));
  };

  const playAdRef = useRef(playAd);
  playAdRef.current = playAd;
  const currentItemRef = useRef(currentItem);
  currentItemRef.current = currentItem;
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  useEffect(() => {
    synthesizerRef.current = new VoiceAdSynthesizer();
    setPlaylist(getAudioAdPlaylist());

    const handleOpenAudioAd = () => {
      const fresh = getAudioAdPlaylist();
      setPlaylist(fresh);
      setIsCollapsed(false);
      playAdRef.current(fresh[currentIndexRef.current] || fresh[0]);
    };
    const handleToggleAudioAd = () => {
      if (isPlayingRef.current) {
        synthesizerRef.current?.stop();
        setIsPlaying(false);
        return;
      }
      playAdRef.current(currentItemRef.current);
    };
    window.addEventListener(AUDIO_AD_OPEN_EVENT, handleOpenAudioAd);
    window.addEventListener(AUDIO_AD_TOGGLE_EVENT, handleToggleAudioAd);

    return () => {
      window.removeEventListener(AUDIO_AD_OPEN_EVENT, handleOpenAudioAd);
      window.removeEventListener(AUDIO_AD_TOGGLE_EVENT, handleToggleAudioAd);
      if (synthesizerRef.current) {
        synthesizerRef.current.stop();
      }
    };
  }, []);

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }
    playAd(currentItem);
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % playlist.length);
  };

  const handleHide = () => {
    stopPlayback();
  };

  // Cambio spot mentre suona: riparte il nuovo.
  useEffect(() => {
    if (isPlaying && currentItem) playAd(currentItem);
  }, [currentIndex]);

  if (!currentItem) return null;

  return (
    <>
      {isPlaying && (
      <div className="fixed bottom-16 right-3 sm:right-6 z-40 max-w-sm w-[calc(100vw-24px)] sm:w-80 transition-all duration-300">
        {isCollapsed ? (
          // Pillola mini-player Spot Audio discreta e non invasiva
          <div className="bg-zinc-950/90 backdrop-blur-md border border-zinc-800 shadow-xl rounded-full px-3 py-2 flex items-center justify-between gap-2.5 text-xs text-white">
            <button
              type="button"
              onClick={() => setIsCollapsed(false)}
              className="flex items-center gap-2 text-left flex-1 min-w-0 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-[#00ff66] shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">Pubblicità Audio</div>
                <div className="text-[11px] font-bold truncate text-zinc-200">{currentItem.title}</div>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Pausa Spot Audio' : 'Play Spot Audio'}
                className="w-7 h-7 rounded-full bg-[#00ff66] hover:bg-[#00e65c] text-black flex items-center justify-center transition-colors cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={() => setIsCollapsed(false)}
                aria-label="Espandi Spot Audio"
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleHide}
                aria-label="Chiudi Spot Audio"
                className="p-1 text-zinc-400 hover:text-rose-400 cursor-pointer text-xs font-bold leading-none"
              >
                ×
              </button>
            </div>
          </div>
        ) : (
          // Scheda Spot Audio espansa con dettagli e chiamata all'azione
          <div className="bg-zinc-950/95 backdrop-blur-lg border border-zinc-800 shadow-2xl rounded-2xl p-3.5 text-xs text-white space-y-2.5">
            {/* Top header Spot Audio */}
            <div className="flex items-center justify-between pb-1 border-b border-zinc-800/80">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-[#00ff66]" />
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400">
                  Pubblicità Audio · In Onda
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIsCollapsed(true)}
                  aria-label="Riduci Spot Audio"
                  className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleHide}
                  aria-label="Chiudi Spot Audio"
                  className="p-1 text-zinc-400 hover:text-rose-400 cursor-pointer text-xs font-bold leading-none"
                >
                  ×
                </button>
              </div>
            </div>

            {/* Dettagli elemento in onda */}
            <div className="p-2.5 bg-zinc-900/80 rounded-xl border border-zinc-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-bold uppercase">
                  {currentItem.categoryLabel}
                </span>
                <span className="text-[9px] text-zinc-400">
                  {currentItem.city ? `${currentItem.city} · ` : ''}
                  {currentItem.merchantOrSellerName}
                </span>
              </div>

              <div className="font-bold text-[12px] text-white line-clamp-1">{currentItem.title}</div>
              <p className="text-[11px] text-zinc-300 line-clamp-2 leading-relaxed italic">
                &ldquo;{currentItem.script}&rdquo;
              </p>
            </div>

            {/* Controlli playback */}
            <div className="flex items-center justify-between pt-0.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="px-3 py-1.5 rounded-lg bg-[#00ff66] hover:bg-[#00e65c] text-black font-black text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'Pausa' : 'Ascolta'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Prossimo Spot"
                  className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 cursor-pointer"
                  title="Prossimo spot"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  className="p-1.5 text-zinc-400 hover:text-white cursor-pointer"
                  title={isMuted ? 'Riattiva audio' : 'Muto'}
                >
                  {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      )}
    </>
  );
};

export default AudioAdOverlay;
