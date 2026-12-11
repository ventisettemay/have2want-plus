export interface AirdropCampaign {
  id: string;
  name: string;
  url: string;
  verified: boolean;
}

export const VERIFIED_AIRDROP_DOMAINS: string[] = ['minepi.com', 'developers.minepi.com'];

export const VERIFIED_AIRDROPS: AirdropCampaign[] = [
  { id: 'pi-dev', name: 'Pi Developers', url: 'https://developers.minepi.com', verified: true },
  { id: 'pi-main', name: 'Pi Network', url: 'https://minepi.com/app', verified: true },
];

export function isCertifiedAirdropUrl(raw: string): boolean {
  try {
    if (!raw || typeof raw !== 'string') return false;
    const u = new URL(raw);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return VERIFIED_AIRDROP_DOMAINS.some((d) => host === d || host.endsWith('.' + d));
  } catch {
    return false;
  }
}
