// Priorità per Paese: prima gli Stati dove la comunità Pi è più numerosa.
// Nessuno Stato viene escluso dagli elenchi: cambia solo l'ordine in cui compare.
//
// Pi Network non pubblica il numero di utenti per Paese. Queste posizioni vengono da tre
// segnali indipendenti, tutti stimati, e vanno riviste quando escono dati nuovi:
//
// 1. Traffico web su minepi.com (analytics primo semestre 2024):
//    Vietnam ~10,0%, India ~9,9%, Stati Uniti ~8,5%, Nigeria ~7,7%, Indonesia ~7,0%.
// 2. Sondaggio informale delle comunità, dichiarato non ufficiale: Nigeria ~10%,
//    India ~9%, Vietnam ~7%, Indonesia ~6%, Filippine ~5%, Stati Uniti ~4%,
//    Brasile ~3%, Russia ~3%.
// 3. Nodi attivi (fine 2023 - inizio 2024): Corea del Sud 26.691, Vietnam 19.142,
//    Stati Uniti 9.322, Cina tra i primi quattro.
//    https://www.hokanews.com/2024/04/breaking-pi-network-top-10-countries.html
//
// Regola adottata: gruppo principale = almeno due segnali su tre. Gli altri gruppi
// raccolgono le comunità documentate ma più piccole; il resto del mondo resta servito
// allo stesso modo, solo più in basso nell'elenco.

export type PiPriorityGroupId = 'home' | 'core' | 'growing' | 'rest';

/** Data dell'ultimo aggiornamento dei segnali: va cambiata insieme ai numeri qui sopra. */
export const PI_RANKING_AS_OF = '2025-08-08';

/** Mercato di casa: in cima agli elenchi e valore iniziale del selettore. */
export const PI_HOME_COUNTRY = 'IT';

export const PI_PRIORITY_GROUPS: ReadonlyArray<{ id: PiPriorityGroupId; label: string }> = [
  { id: 'home', label: 'Il tuo Paese' },
  { id: 'core', label: 'Comunità Pi principale' },
  { id: 'growing', label: 'Comunità Pi in crescita' },
  { id: 'rest', label: 'Tutti gli altri Paesi' },
];

export const PI_CORE_COUNTRIES: readonly string[] = [
  'VN', 'IN', 'NG', 'ID', 'US', 'PH', 'BR', 'KR', 'PK', 'BD', 'MY', 'KE', 'JP', 'TR', 'RU',
];

export const PI_GROWING_COUNTRIES: readonly string[] = [
  // Africa
  'GH', 'UG', 'TZ', 'ZA', 'EG', 'MA', 'DZ', 'ET', 'CM', 'CI', 'SN', 'ZW', 'ZM',
  // Asia e Medio Oriente
  'CN', 'NP', 'LK', 'TH', 'MM', 'KH', 'TW', 'SG', 'AE', 'SA', 'IQ', 'IR', 'IL',
  // Europa
  'UA', 'RO', 'PL', 'ES', 'FR', 'DE', 'GB', 'NL', 'PT', 'GR', 'AL', 'RS', 'CH', 'SE',
  // Americhe e Oceania
  'MX', 'CO', 'AR', 'CL', 'PE', 'VE', 'GT', 'DO', 'CA', 'EC', 'AU', 'NZ',
];

/** Segnali grezzi, solo dove esistono numeri pubblici. Percentuali sul totale mondiale. */
export const PI_NETWORK_SIGNALS: Readonly<
  Record<string, { trafficPct?: number; surveyPct?: number; nodes?: number }>
> = {
  VN: { trafficPct: 10.03, surveyPct: 7, nodes: 19142 },
  IN: { trafficPct: 9.85, surveyPct: 9 },
  US: { trafficPct: 8.45, surveyPct: 4, nodes: 9322 },
  NG: { trafficPct: 7.7, surveyPct: 10 },
  ID: { trafficPct: 7.0, surveyPct: 6 },
  PH: { surveyPct: 5 },
  BR: { surveyPct: 3 },
  RU: { surveyPct: 3 },
  KR: { nodes: 26691 },
};

const CORE = new Set(PI_CORE_COUNTRIES);
const GROWING = new Set(PI_GROWING_COUNTRIES);

export function piPriorityGroup(code?: string): PiPriorityGroupId {
  const key = String(code || '').trim().toUpperCase();
  if (key === PI_HOME_COUNTRY) return 'home';
  if (CORE.has(key)) return 'core';
  if (GROWING.has(key)) return 'growing';
  return 'rest';
}

const GROUP_ORDER: PiPriorityGroupId[] = ['home', 'core', 'growing', 'rest'];

/** 0 = mercato di casa, 1 = comunità principale, 2 = in crescita, 3 = tutti gli altri. */
export function piPriorityRank(code?: string): number {
  return GROUP_ORDER.indexOf(piPriorityGroup(code));
}

/** Ordine degli elenchi: gruppo Pi, poi alfabetico. */
export function compareByPiPriority(
  a: { code: string; name: string },
  b: { code: string; name: string }
): number {
  const delta = piPriorityRank(a.code) - piPriorityRank(b.code);
  return delta !== 0 ? delta : a.name.localeCompare(b.name, 'it');
}

/** Copia ordinata di un elenco di Stati: non modifica l'originale. */
export function sortByPiPriority<T extends { code: string; name: string }>(items: readonly T[]): T[] {
  return [...items].sort(compareByPiPriority);
}

/** Classifica dei gruppi, nell'ordine in cui vanno mostrati. */
export function groupByPiPriority<T extends { code: string; name: string }>(
  items: readonly T[]
): Array<{ id: PiPriorityGroupId; label: string; items: T[] }> {
  const sorted = [...items].sort(compareByPiPriority);
  return PI_PRIORITY_GROUPS.map((group) => ({
    ...group,
    items: sorted.filter((item) => piPriorityGroup(item.code) === group.id),
  })).filter((group) => group.items.length > 0);
}
