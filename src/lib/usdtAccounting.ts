// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// HAVE2WANT - USDT ACCOUNTING SERVICE
// Ledger commissioni affiliate (eBay/AliExpress) pending→confirmed→paid
// Conversione via piRealPriceService.getCachedPiRealPrice()
// ============================================================================

import { getCachedPiRealPrice } from './piRealPriceService';

export type CommissionSource = 'ebay' | 'aliexpress' | 'amazon' | 'other';
export type CommissionStatus = 'pending' | 'confirmed' | 'paid' | 'cancelled';

export interface AffiliateCommission {
  id: string;
  source: CommissionSource;
  externalOrderId: string;
  externalTransactionId?: string;
  amountUsdt: number;
  amountPi: number;              // Calcolato al momento della conferma
  piUsdtRate: number;            // Rate usato per conversione
  status: CommissionStatus;
  createdAt: string;
  confirmedAt?: string;
  paidAt?: string;
  cancelledAt?: string;
  metadata?: Record<string, unknown>;
}

export interface AccountingSummary {
  totalPendingUsdt: number;
  totalConfirmedUsdt: number;
  totalPaidUsdt: number;
  totalPendingPi: number;
  totalConfirmedPi: number;
  totalPaidPi: number;
  bySource: Record<CommissionSource, { usdt: number; pi: number; count: number }>;
}

const STORAGE_KEY = 'h2w_usdt_accounting';

function loadCommissions(): AffiliateCommission[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

function saveCommissions(commissions: AffiliateCommission[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(commissions));
}

function generateId(): string {
  return `comm_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
}

export async function recordCommission(
  source: CommissionSource,
  externalOrderId: string,
  amountUsdt: number,
  metadata?: Record<string, unknown>
): Promise<AffiliateCommission> {
  const rate = await getCachedPiRealPrice();
  const amountPi = amountUsdt / rate;
  
  const commission: AffiliateCommission = {
    id: generateId(),
    source,
    externalOrderId,
    amountUsdt,
    amountPi,
    piUsdtRate: rate,
    status: 'pending',
    createdAt: new Date().toISOString(),
    metadata,
  };
  
  const commissions = loadCommissions();
  commissions.push(commission);
  saveCommissions(commissions);
  
  return commission;
}

export function confirmCommission(commissionId: string): AffiliateCommission | null {
  const commissions = loadCommissions();
  const index = commissions.findIndex(c => c.id === commissionId);
  
  if (index === -1) return null;
  if (commissions[index].status !== 'pending') return null;
  
  commissions[index] = {
    ...commissions[index],
    status: 'confirmed',
    confirmedAt: new Date().toISOString(),
  };
  
  saveCommissions(commissions);
  return commissions[index];
}

export function payCommission(commissionId: string): AffiliateCommission | null {
  const commissions = loadCommissions();
  const index = commissions.findIndex(c => c.id === commissionId);
  
  if (index === -1) return null;
  if (commissions[index].status !== 'confirmed') return null;
  
  commissions[index] = {
    ...commissions[index],
    status: 'paid',
    paidAt: new Date().toISOString(),
  };
  
  saveCommissions(commissions);
  return commissions[index];
}

export function cancelCommission(commissionId: string): AffiliateCommission | null {
  const commissions = loadCommissions();
  const index = commissions.findIndex(c => c.id === commissionId);
  
  if (index === -1) return null;
  if (commissions[index].status === 'paid') return null;
  
  commissions[index] = {
    ...commissions[index],
    status: 'cancelled',
    cancelledAt: new Date().toISOString(),
  };
  
  saveCommissions(commissions);
  return commissions[index];
}

export function getCommission(commissionId: string): AffiliateCommission | undefined {
  return loadCommissions().find(c => c.id === commissionId);
}

export function getCommissionsByStatus(status: CommissionStatus): AffiliateCommission[] {
  return loadCommissions().filter(c => c.status === status);
}

export function getCommissionsBySource(source: CommissionSource): AffiliateCommission[] {
  return loadCommissions().filter(c => c.source === source);
}

export function getAllCommissions(): AffiliateCommission[] {
  return loadCommissions().sort((a, b) => 
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function getAccountingSummary(): AccountingSummary {
  const commissions = loadCommissions();
  const sources: CommissionSource[] = ['ebay', 'aliexpress', 'amazon', 'other'];
  
  const summary: AccountingSummary = {
    totalPendingUsdt: 0,
    totalConfirmedUsdt: 0,
    totalPaidUsdt: 0,
    totalPendingPi: 0,
    totalConfirmedPi: 0,
    totalPaidPi: 0,
    bySource: {} as Record<CommissionSource, { usdt: number; pi: number; count: number }>,
  };
  
  sources.forEach(s => {
    summary.bySource[s] = { usdt: 0, pi: 0, count: 0 };
  });
  
  commissions.forEach(c => {
    switch (c.status) {
      case 'pending':
        summary.totalPendingUsdt += c.amountUsdt;
        summary.totalPendingPi += c.amountPi;
        break;
      case 'confirmed':
        summary.totalConfirmedUsdt += c.amountUsdt;
        summary.totalConfirmedPi += c.amountPi;
        break;
      case 'paid':
        summary.totalPaidUsdt += c.amountUsdt;
        summary.totalPaidPi += c.amountPi;
        break;
    }
    summary.bySource[c.source].usdt += c.amountUsdt;
    summary.bySource[c.source].pi += c.amountPi;
    summary.bySource[c.source].count += 1;
  });
  
  return summary;
}

export async function recalculatePiAmounts(): Promise<number> {
  const commissions = loadCommissions();
  const rate = await getCachedPiRealPrice();
  let updated = 0;
  
  commissions.forEach(c => {
    if (c.status === 'pending') {
      c.amountPi = c.amountUsdt / rate;
      c.piUsdtRate = rate;
      updated++;
    }
  });
  
  if (updated > 0) saveCommissions(commissions);
  return updated;
}

export function exportAccountingCSV(): string {
  const commissions = getAllCommissions();
  const headers = ['ID', 'Source', 'ExternalOrderId', 'ExternalTransactionId', 'AmountUSDT', 'AmountPI', 'Rate', 'Status', 'CreatedAt', 'ConfirmedAt', 'PaidAt'];
  const rows = commissions.map(c => [
    c.id, c.source, c.externalOrderId, c.externalTransactionId || '',
    c.amountUsdt.toFixed(4), c.amountPi.toFixed(4), c.piUsdtRate.toFixed(4),
    c.status, c.createdAt, c.confirmedAt || '', c.paidAt || ''
  ]);
  
  return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
}

export function clearAllCommissions(): void {
  saveCommissions([]);
}