// Scala dei gradini: cosa serve perché un Paese possa usare HAVE2WANT, e in che ordine.
// Serve a rispondere a una domanda sola per volta: qual è il PRIMO gradino che manca.
// Finché quel gradino non è colmato, i successivi non contano.
//
// Ogni gradino dichiara da dove viene il suo stato. Dove il dato non esiste ancora,
// lo stato è "non_misurato": è un'informazione, non una scusa.

import { COUNTRY_PRICING_CATALOG } from '@/lib/countryAdvertisingPricing';
import { piPriorityGroup, piPriorityRank, type PiPriorityGroupId } from '@/data/piNetworkPriority';
import { WORLD_COUNTRIES } from '@/lib/worldAtlas';

export type ReadinessStatus = 'pronto' | 'parziale' | 'assente' | 'non_misurato';

export type ReadinessStepId = 'lingua' | 'prezzo' | 'porta' | 'offerta' | 'misura' | 'verifica';

export interface ReadinessStepDef {
  id: ReadinessStepId;
  label: string;
  question: string;
}

export interface ReadinessStep extends ReadinessStepDef {
  status: ReadinessStatus;
  detail: string;
}

export const READINESS_STEPS: readonly ReadinessStepDef[] = [
  { id: 'lingua', label: 'Lingua', question: 'Quel Paese può leggere l’app?' },
  { id: 'prezzo', label: 'Prezzo', question: 'C’è un listino calibrato su quel Paese?' },
  { id: 'porta', label: 'Porta', question: 'Quale pagina risolve il bisogno numero uno lì?' },
  { id: 'offerta', label: 'Offerta', question: 'Ci sono esercenti e prodotti in quel Paese?' },
  { id: 'misura', label: 'Misura', question: 'Quale numero dice se sta funzionando?' },
  { id: 'verifica', label: 'Verifica', question: 'La previsione era giusta?' },
];

/** Lingue in cui l’interfaccia esiste davvero: oggi solo l’italiano. */
export const APP_LANGUAGES: readonly string[] = ['it'];

/** Stati con un listino pubblicitario calibrato; per gli altri vale il listino internazionale. */
export const CALIBRATED_PRICING_COUNTRIES: readonly string[] = Object.keys(COUNTRY_PRICING_CATALOG)
  .filter((code) => code !== 'GLOBAL')
  .sort();

const CALIBRATED = new Set(CALIBRATED_PRICING_COUNTRIES);
const ATLAS_NAMES = new Map(WORLD_COUNTRIES.map((c) => [c.code.toUpperCase(), c.name]));

function step(id: ReadinessStepId, status: ReadinessStatus, detail: string): ReadinessStep {
  const def = READINESS_STEPS.find((s) => s.id === id)!;
  return { ...def, status, detail };
}

/** I sei gradini di un Paese, con lo stato reale di ciascuno. */
export function countryReadiness(rawCode?: string): ReadinessStep[] {
  const code = String(rawCode || '').trim().toUpperCase();
  const speaksItalian = code === 'IT';

  return [
    step(
      'lingua',
      APP_LANGUAGES.length === 1 && speaksItalian ? 'pronto' : 'assente',
      speaksItalian
        ? 'L’app è scritta in italiano: questo Paese la legge.'
        : 'L’app esiste solo in italiano: qui nessuno può usarla, qualunque altra cosa si faccia.'
    ),
    step(
      'prezzo',
      CALIBRATED.has(code) ? 'pronto' : 'parziale',
      CALIBRATED.has(code)
        ? 'Listino pubblicitario calibrato su questo Paese.'
        : 'Nessun listino locale: si applica quello internazionale, senza calibrazione.'
    ),
    step('porta', 'non_misurato', 'Quale pagina funzioni come porta lo dicono i dati d’uso, che non sono ancora raccolti.'),
    step('offerta', 'non_misurato', 'Esercenti e prodotti per Paese vanno contati sul database, non stimati a mano.'),
    step('misura', 'assente', 'Nessun evento registrato: non esiste ancora il numero che dice se funziona.'),
    step('verifica', 'assente', 'Senza misura non c’è confronto fra previsione e risultato.'),
  ];
}

/** Primo gradino non pronto: è l’unico su cui ha senso lavorare adesso per quel Paese. */
export function firstGap(rawCode?: string): ReadinessStep {
  const steps = countryReadiness(rawCode);
  return steps.find((s) => s.status === 'assente' || s.status === 'parziale' || s.status === 'non_misurato') || steps[steps.length - 1];
}

export interface CountryAttack {
  code: string;
  name: string;
  piGroup: PiPriorityGroupId;
  gap: ReadinessStep;
  /** Quanti gradini sono già a posto prima del primo buco. */
  readySteps: number;
}

/** Ordine di attacco: prima i Paesi con la comunità Pi più grande, ognuno col suo primo buco. */
export function attackList(): CountryAttack[] {
  return WORLD_COUNTRIES.map((country) => {
    const code = country.code.toUpperCase();
    const steps = countryReadiness(code);
    return {
      code,
      name: country.name,
      piGroup: piPriorityGroup(code),
      gap: firstGap(code),
      readySteps: steps.filter((s) => s.status === 'pronto').length,
    };
  }).sort((a, b) => {
    const delta = piPriorityRank(a.code) - piPriorityRank(b.code);
    return delta !== 0 ? delta : a.name.localeCompare(b.name, 'it');
  });
}

/** Quanti Paesi sono fermi allo stesso gradino: dice dove si accumula il ritardo. */
export function gapDistribution(): Record<ReadinessStepId, number> {
  const counts = { lingua: 0, prezzo: 0, porta: 0, offerta: 0, misura: 0, verifica: 0 } as Record<
    ReadinessStepId,
    number
  >;
  WORLD_COUNTRIES.forEach((country) => {
    counts[firstGap(country.code).id] += 1;
  });
  return counts;
}

export function countryName(rawCode: string): string {
  const code = String(rawCode || '').toUpperCase();
  return ATLAS_NAMES.get(code) || code;
}
