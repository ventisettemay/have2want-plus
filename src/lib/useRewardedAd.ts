import { useState, useCallback, useRef } from 'react';
import {
  runGateOnce,
  type GateReason,
  type GateResult,
  type GateStage,
} from './rewardedGate';

export type { GateReason };
export type RewardedAdStage = GateStage;
export type RewardedAdResult = GateResult;

/**
 * Gate video/spot per apertura, pubblicazione e modifica degli annunci (zero punti).
 * Ordine: Pi Ads SDK (se presente) → spot interno H2W.
 * Il gate è bloccante: senza spot completato restituisce `completed: false`.
 */
export function useRewardedAd() {
  const [stage, setStage] = useState<RewardedAdStage>('IDLE');
  const [isPlaying, setIsPlaying] = useState(false);
  const [countdownSec, setCountdownSec] = useState(0);
  const [providerLabel, setProviderLabel] = useState<string>('');
  const cancelRef = useRef(false);
  const inFlightRef = useRef<Promise<RewardedAdResult> | null>(null);

  const cancelGate = useCallback(() => {
    cancelRef.current = true;
    setStage('IDLE');
    setCountdownSec(0);
    setIsPlaying(false);
  }, []);

  const runRewardedGate = useCallback(
    (contextLabel = 'Pubblicazione'): Promise<RewardedAdResult> => {
      if (inFlightRef.current) {
        return inFlightRef.current;
      }

      cancelRef.current = false;
      setIsPlaying(true);
      setStage('IDLE');
      setProviderLabel(`Spot • ${contextLabel}`);

      const piAds =
        typeof window !== 'undefined' ? (window as any).Pi?.Ads : null;
      const showPiAds =
        piAds && typeof piAds.showAd === 'function'
          ? async () => {
              const res = await piAds.showAd('rewarded');
              return typeof res === 'string' ? res : res?.result;
            }
          : undefined;

      const promise = runGateOnce({
        now: () => Date.now(),
        sleep: (ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
        showPiAds,
        isCancelled: () => cancelRef.current,
        isHidden: () =>
          typeof document !== 'undefined' && document.visibilityState === 'hidden',
        onStage: (next, label) => {
          setStage(next);
          if (label) setProviderLabel(label);
          setCountdownSec(next === 'H2W_INTERNAL' ? 2 : 0);
        },
      }).finally(() => {
        inFlightRef.current = null;
        setIsPlaying(false);
        setCountdownSec(0);
      });

      inFlightRef.current = promise;
      return promise;
    },
    []
  );

  const resetGate = useCallback(() => {
    cancelRef.current = true;
    setStage('IDLE');
    setIsPlaying(false);
    setCountdownSec(0);
    setProviderLabel('');
  }, []);

  return {
    stage,
    isPlaying,
    countdownSec,
    providerLabel,
    runRewardedGate,
    cancelGate,
    resetGate,
  };
}
