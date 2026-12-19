import { describe, it, expect, beforeEach } from 'vitest';
import {
  resetForTests as resetAdStore,
  saveCampaign,
  getCampaign,
  saveCreative,
  getCreative,
  getDailyCaps,
  getRateLimit,
  incrementRateLimit,
} from '../server/adStore';
import {
  resetForTests as resetOrders,
  getOrder,
  deleteOrder,
} from '../server/adOrders';
import {
  resetCreativeStoreForTests,
  createProject,
  getProject,
  getMedia,
} from '../server/adCreativeStore';
import type { AdCampaign } from '../server/adTypes';

function makeCampaign(id: string): AdCampaign {
  return {
    id,
    advertiserId: 'adv_1',
    advertiserUsername: '@adv',
    title: 'Campagna',
    description: 'desc',
    budgetTotal: 100,
    budgetRemaining: 100,
    costPerImpression: 1,
    rewardPercentToUser: 10,
    startDate: Date.now() - 1000,
    endDate: Date.now() + 86400000,
    status: 'active',
    targeting: {},
    creativeIds: [],
    stats: { impressions: 0, certifiedImpressions: 0, spend: 0, rewards: 0 },
    createdAt: Date.now(),
    updatedAt: Date.now(),
    idempotencyKey: `idem_${id}`,
  };
}

describe('Prototype pollution sugli store pubblicitari', () => {
  beforeEach(() => {
    resetAdStore();
    resetOrders();
    resetCreativeStoreForTests();
  });

  it('le chiavi riservate non restituiscono mai un valore', () => {
    expect(getCampaign('__proto__')).toBeNull();
    expect(getCampaign('constructor')).toBeNull();
    expect(getCreative('prototype')).toBeNull();
    expect(getOrder('__proto__')).toBeNull();
    expect(getProject('__proto__')).toBeNull();
    expect(getMedia('__proto__')).toBeNull();
    expect(getDailyCaps('__proto__', '')).toBeNull();
    expect(getRateLimit('__proto__')).toBeNull();
  });

  it('salvare con id __proto__ non tocca Object.prototype', () => {
    saveCampaign(makeCampaign('__proto__'));
    saveCreative({
      id: '__proto__',
      campaignId: 'c1',
      advertiserId: 'adv_1',
      type: 'banner',
      format: 'banner',
      status: 'pending',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    } as never);

    expect(({} as Record<string, unknown>).status).toBeUndefined();
    expect(({} as Record<string, unknown>).title).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'status')).toBe(false);
    expect(getCampaign('__proto__')).toBeNull();
  });

  it('incrementRateLimit nega le chiavi riservate', () => {
    const result = incrementRateLimit('__proto__', 60_000, 10);
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it('deleteOrder rifiuta le chiavi riservate', () => {
    expect(deleteOrder('__proto__')).toBe(false);
    expect(deleteOrder('constructor')).toBe(false);
  });

  it('gli id validi continuano a funzionare', () => {
    saveCampaign(makeCampaign('camp_ok'));
    expect(getCampaign('camp_ok')?.id).toBe('camp_ok');

    const project = createProject({
      advertiserId: 'adv_1',
      advertiserUsername: '@adv',
      name: 'Locandina',
      type: 'poster',
      canvasState: {},
      width: 1080,
      height: 1080,
      format: 'poster',
    } as never);
    expect(getProject(project.id)?.id).toBe(project.id);
  });
});
