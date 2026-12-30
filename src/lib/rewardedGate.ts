/**
 * Motore del gate video (spot) per la pubblicazione.
 *
 * Regola: il gate riesce solo se lo spot viene davvero completato.
 *  - Pi Ads disponibile: serve AD_REWARDED. AD_CLOSED, timeout o errore non sbloccano.
 *  - Pi Ads assente o in errore: si mostra lo spot interno H2W, che vale solo se
 *    arriva in fondo senza annullamento e senza scheda nascosta.
 *
 * Nessuna uscita restituisce `completed: true` senza una visione completata.
 */

export type GateStage = 'IDLE' | 'H2W_INTERNAL' | 'PI_ADS' | 'COMPLETED' | 'REJECTED';

export type GateProvider = 'PI_ADS' | 'H2W_INTERNAL' | 'NONE';

export type GateReason =
  | 'pi_ads_rewarded'
  | 'internal_spot_completed'
  | 'ad_closed'
  | 'pi_ads_timeout'
  | 'pi_ads_error'
  | 'cancelled'
  | 'hidden';

export interface GateResult {
  completed: boolean;
  provider: GateProvider;
  reason: GateReason;
  durationMs: number;
}

export interface GateDeps {
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  showPiAds?: () => Promise<string | undefined>;
  isCancelled: () => boolean;
  isHidden: () => boolean;
  onStage?: (stage: GateStage, providerLabel?: string) => void;
  timeoutMs?: number;
  internalStepMs?: number;
  internalSteps?: number;
}

export const GATE_TIMEOUT_MS = 4000;
export const INTERNAL_SPOT_STEP_MS = 650;
export const INTERNAL_SPOT_STEPS = 2;

const TIMEOUT_SENTINEL = '__GATE_TIMEOUT__';

function makeResult(
  completed: boolean,
  provider: GateProvider,
  reason: GateReason,
  startedAt: number,
  now: () => number
): GateResult {
  return { completed, provider, reason, durationMs: Math.max(0, now() - startedAt) };
}

export async function runGateOnce(deps: GateDeps): Promise<GateResult> {
  const startedAt = deps.now();
  const timeoutMs = deps.timeoutMs ?? GATE_TIMEOUT_MS;
  const stepMs = deps.internalStepMs ?? INTERNAL_SPOT_STEP_MS;
  const steps = deps.internalSteps ?? INTERNAL_SPOT_STEPS;

  if (deps.showPiAds) {
    deps.onStage?.('PI_ADS', 'Pi Network Ads');
    try {
      const outcome = await Promise.race([
        deps.showPiAds(),
        deps.sleep(timeoutMs).then(() => TIMEOUT_SENTINEL),
      ]);
      if (outcome === 'AD_REWARDED') {
        return makeResult(true, 'PI_ADS', 'pi_ads_rewarded', startedAt, deps.now);
      }
      if (outcome === TIMEOUT_SENTINEL) {
        return makeResult(false, 'PI_ADS', 'pi_ads_timeout', startedAt, deps.now);
      }
      if (outcome === 'AD_CLOSED') {
        return makeResult(false, 'PI_ADS', 'ad_closed', startedAt, deps.now);
      }
      return makeResult(false, 'PI_ADS', 'pi_ads_error', startedAt, deps.now);
    } catch {
      // SDK in errore: si prosegue con lo spot interno, che resta bloccante.
    }
  }

  deps.onStage?.('H2W_INTERNAL', 'Spot H2W');
  for (let step = 0; step < steps; step++) {
    await deps.sleep(stepMs);
    if (deps.isCancelled()) {
      return makeResult(false, 'H2W_INTERNAL', 'cancelled', startedAt, deps.now);
    }
    if (deps.isHidden()) {
      return makeResult(false, 'H2W_INTERNAL', 'hidden', startedAt, deps.now);
    }
  }

  return makeResult(true, 'H2W_INTERNAL', 'internal_spot_completed', startedAt, deps.now);
}
