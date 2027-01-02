import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import WorldEmergencyModal from '../src/components/have2want/WorldEmergencyModal';
import {
  EMERGENCY_COUNTRY_GROUPS,
  EMERGENCY_COUNTRY_OPTIONS,
} from '../src/lib/worldEmergency';
import {
  PI_CORE_COUNTRIES,
  PI_GROWING_COUNTRIES,
  PI_HOME_COUNTRY,
  PI_PRIORITY_GROUPS,
  compareByPiPriority,
  groupByPiPriority,
  piPriorityGroup,
  piPriorityRank,
} from '../src/data/piNetworkPriority';

describe('Priorità per Paese: prima la comunità Pi, senza escludere nessuno', () => {
  it('l’Italia è in cima, lo standard internazionale in fondo', () => {
    expect(EMERGENCY_COUNTRY_OPTIONS[0].code).toBe('DEFAULT');
    expect(EMERGENCY_COUNTRY_OPTIONS[1].code).toBe(PI_HOME_COUNTRY);
    expect(EMERGENCY_COUNTRY_OPTIONS.at(-1)?.code).not.toBe('DEFAULT');
  });

  it('Vietnam, Nigeria, India, Indonesia e Stati Uniti precedono i mercati in crescita', () => {
    const pos = (code: string) => EMERGENCY_COUNTRY_OPTIONS.findIndex((o) => o.code === code);
    ['VN', 'NG', 'IN', 'ID', 'US', 'PH', 'BR'].forEach((code) => {
      expect(pos(code)).toBeLessThan(pos('DE'));
      expect(pos(code)).toBeLessThan(pos('FR'));
      expect(pos(code)).toBeLessThan(pos('PL'));
    });
  });

  it('nessuno Stato esce dall’elenco: 250 più lo standard internazionale', () => {
    expect(EMERGENCY_COUNTRY_OPTIONS).toHaveLength(251);
    expect(new Set(EMERGENCY_COUNTRY_OPTIONS.map((o) => o.code)).size).toBe(251);
  });

  it('i gruppi coprono ogni Stato esattamente una volta', () => {
    const flat = EMERGENCY_COUNTRY_GROUPS.flatMap((group) => group.options.map((o) => o.code));
    expect(flat.sort()).toEqual(EMERGENCY_COUNTRY_OPTIONS.map((o) => o.code).sort());
    expect(EMERGENCY_COUNTRY_GROUPS.at(-1)?.id).toBe('international');
    expect(EMERGENCY_COUNTRY_GROUPS.map((group) => group.label)).toEqual([
      'Il tuo Paese',
      'Comunità Pi principale',
      'Comunità Pi in crescita',
      'Tutti gli altri Paesi',
      'Standard internazionale',
    ]);
  });

  it('ogni codice dei gruppi Pi esiste davvero nell’atlante', () => {
    const known = new Set(EMERGENCY_COUNTRY_OPTIONS.map((o) => o.code));
    [...PI_CORE_COUNTRIES, ...PI_GROWING_COUNTRIES].forEach((code) => {
      expect(known.has(code), code).toBe(true);
    });
  });

  it('dentro un gruppo l’ordine è alfabetico', () => {
    const growing = EMERGENCY_COUNTRY_GROUPS.find((group) => group.id === 'growing');
    const names = growing?.options.map((o) => o.name) || [];
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'it')));
  });

  it('un codice ignoto finisce nel gruppo di coda, senza errori', () => {
    expect(piPriorityGroup('XX')).toBe('rest');
    expect(piPriorityGroup(undefined)).toBe('rest');
    expect(piPriorityRank('IT')).toBe(0);
    expect(compareByPiPriority({ code: 'IT', name: 'Italia' }, { code: 'ZZ', name: 'Zeta' })).toBeLessThan(0);
  });

  it('il raggruppamento lascia fuori i gruppi vuoti', () => {
    const groups = groupByPiPriority([{ code: 'IT', name: 'Italia' }]);
    expect(groups).toHaveLength(1);
    expect(groups[0].id).toBe('home');
    expect(PI_PRIORITY_GROUPS).toHaveLength(4);
  });

  it('il selettore della pagina Soccorso mostra i gruppi in ordine', () => {
    const html = renderToStaticMarkup(
      React.createElement(WorldEmergencyModal, { isOpen: true, embedded: true, defaultCountryCode: 'IT' })
    );
    const order = PI_PRIORITY_GROUPS.map((group) => html.indexOf(`label="${group.label}"`));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect(html).toContain('Comunità Pi principale');
    const italy = html.indexOf('value="IT"');
    expect(italy).toBeGreaterThan(order[0]);
    expect(italy).toBeLessThan(order[1]);
    expect(html.match(/<option /g)).toHaveLength(251);
  });
});
