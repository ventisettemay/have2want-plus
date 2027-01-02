import { WORLD_EMERGENCY_NUMBERS, WORLD_EMERGENCY_SOURCE } from '@/data/emergencyNumbersWorld';
import {
  groupByPiPriority,
  compareByPiPriority,
  type PiPriorityGroupId,
} from '@/data/piNetworkPriority';
import { WORLD_COUNTRIES } from '@/lib/worldAtlas';
import {
  WORLD_EMERGENCY_SERVICES,
  type CountryEmergencyNumbers,
} from './externalGatewayServices';

export interface ResolvedEmergencyNumbers extends CountryEmergencyNumbers {
  /** false quando lo Stato non compare in nessun elenco: si usa lo standard 112. */
  hasData: boolean;
  /** true quando i numeri vengono dalla scheda curata (con linee di ascolto e portale). */
  curated: boolean;
}

const ATLAS_BY_CODE = new Map(WORLD_COUNTRIES.map((country) => [country.code.toUpperCase(), country]));

/**
 * Numeri di emergenza per un codice Stato.
 * Ordine: scheda curata (36 Stati, con linee antiviolenza e portale ufficiale),
 * elenco pubblico per gli altri, altrimenti standard internazionale 112.
 */
export function resolveEmergencyNumbers(code?: string): ResolvedEmergencyNumbers {
  const key = String(code || '').trim().toUpperCase();

  const curated = WORLD_EMERGENCY_SERVICES[key];
  if (curated) return { ...curated, hasData: true, curated: true };

  const row = WORLD_EMERGENCY_NUMBERS[key];
  const atlas = ATLAS_BY_CODE.get(key);
  if (row) {
    return {
      countryCode: key,
      countryName: atlas?.name || key,
      flag: atlas?.flag || '🌐',
      universalEmergency: row.universal,
      medicalEmergency: row.ambulance,
      police: row.police,
      firefighters: row.fire,
      crisisOrWomenHelpline: '',
      officialEmergencyPortal: WORLD_EMERGENCY_SOURCE,
      hasData: true,
      curated: false,
    };
  }

  return { ...WORLD_EMERGENCY_SERVICES.DEFAULT, hasData: false, curated: false };
}

export interface EmergencyCountryOption {
  code: string;
  flag: string;
  name: string;
}

const INTERNATIONAL_OPTION: EmergencyCountryOption = {
  code: 'DEFAULT',
  flag: WORLD_EMERGENCY_SERVICES.DEFAULT.flag,
  name: WORLD_EMERGENCY_SERVICES.DEFAULT.countryName,
};

/** Tutti gli Stati dell'atlante, ordinati per comunità Pi: il tuo Paese, la principale, la crescita, gli altri. */
const ATLAS_OPTIONS: EmergencyCountryOption[] = WORLD_COUNTRIES.map((country) => ({
  code: country.code.toUpperCase(),
  flag: country.flag,
  name: country.name,
})).sort(compareByPiPriority);

/**
 * Stati selezionabili: tutti quelli dell'atlante più lo standard internazionale,
 * che resta in coda perché è la riserva quando il Paese non è noto.
 */
export const EMERGENCY_COUNTRY_OPTIONS: EmergencyCountryOption[] = [
  INTERNATIONAL_OPTION,
  ...ATLAS_OPTIONS,
];

export interface EmergencyCountryGroup {
  id: PiPriorityGroupId | 'international';
  label: string;
  options: EmergencyCountryOption[];
}

/** Stessi Stati, divisi nei gruppi mostrati nel selettore. */
export const EMERGENCY_COUNTRY_GROUPS: EmergencyCountryGroup[] = [
  ...groupByPiPriority(ATLAS_OPTIONS).map((group) => ({
    id: group.id,
    label: group.label,
    options: group.items,
  })),
  { id: 'international', label: 'Standard internazionale', options: [INTERNATIONAL_OPTION] },
];
