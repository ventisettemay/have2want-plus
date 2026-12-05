import { vaultGet, vaultSet, vaultRemove } from '@/lib/vaultStorage';
// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// HAVE2WANT - ORDINI MARKETPLACE INTERNO
// ============================================================================
// Persistenza locale degli ordini P2P interni. Nessuna simulazione di pagamento:
// un ordine resta "pending_payment" finché il server Pi non conferma la transazione.
// Esteso con: acquisto visibilità (1/2/4 sett Pi), ban commerciale, logistica ordine

import { calculateEcoFee } from './solidarityEconomy';
import { createOrderLogistics, updateLogisticsStatus, confirmPickup } from './orderLogisticsService';
import { executeH2WPayment, calculateH2WPaymentBreakdown, PaymentItemRequest } from './piSdkService';
import { updateListingInCloud } from './firestoreService';
import { ListingVisibilityLevel, Order } from '@/types';

export type MarketplaceOrderStatus = 'pending_payment' | 'paid' | 'cancelled';

export interface MarketplaceOrderInput {
  listingId: string;
  listingTitle: string;
  sellerName: string;
  sellerUsername: string;
  pricePi: number;
  buyerUsername: string;
  recipientUsername?: string;
  giftMessage?: string;
  ecoFeePi?: number;
  netToSellerPi?: number;
  qrPickupCode?: string;
}

export interface MarketplaceOrder extends MarketplaceOrderInput {
  id: string;
  status: MarketplaceOrderStatus;
  createdAt: string;
  updatedAt: string;
  txId?: string;
  paymentError?: string;
  qrPickupValidated?: boolean;
  pickupConfirmedAt?: string;
  pickupConfirmedBy?: string;
}

const STORAGE_PREF_NAME = 'h2w_marketplace_orders_v1';

function readOrders(): MarketplaceOrder[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = vaultGet(STORAGE_PREF_NAME);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn('[MarketplaceOrders] Impossibile leggere gli ordini:', err);
    return [];
  }
}

function writeOrders(orders: MarketplaceOrder[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    vaultSet(STORAGE_PREF_NAME, JSON.stringify(orders));
  } catch (err) {
    console.error('[MarketplaceOrders] Impossibile salvare gli ordini:', err);
  }
}

export function getMarketplaceOrders(buyerUsername?: string): MarketplaceOrder[] {
  const orders = readOrders();
  if (!buyerUsername) return orders;
  return orders.filter((order) => order.buyerUsername === buyerUsername);
}

export function getMarketplaceOrdersForUser(username: string): MarketplaceOrder[] {
  if (!username) return readOrders();
  return readOrders().filter(
    (order) => order.buyerUsername === username || order.sellerUsername === username
  );
}

export function getMarketplaceOrder(orderId: string): MarketplaceOrder | null {
  return readOrders().find((order) => order.id === orderId) || null;
}

export function createMarketplaceOrder(input: MarketplaceOrderInput): MarketplaceOrder {
  if (!input.listingId || !input.listingTitle?.trim()) {
    throw new Error('Annuncio non valido.');
  }
  if (!Number.isFinite(input.pricePi) || input.pricePi <= 0) {
    throw new Error('Prezzo in Pi non valido per questo annuncio.');
  }
  if (!input.buyerUsername) {
    throw new Error('Utente acquirente mancante.');
  }
  if (input.recipientUsername && input.recipientUsername === input.buyerUsername) {
    throw new Error('Il destinatario del regalo deve essere un altro Pioneer.');
  }

  const now = new Date().toISOString();

  // Calcolo eco-fee sull'ordine (commissione ecologica su annunci VENDO in Pi)
  const ecoFeeCalc = calculateEcoFee(input.pricePi);

  const order: MarketplaceOrder = {
    ...input,
    listingTitle: input.listingTitle?.trim(),
    sellerName: input.sellerName || 'Pioniere',
    sellerUsername: input.sellerUsername || '',
    id: `h2w_ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    status: 'pending_payment',
    ecoFeePi: ecoFeeCalc.ecoFeePi,
    netToSellerPi: ecoFeeCalc.netToSellerPi,
    createdAt: now,
    updatedAt: now,
  };

  writeOrders([order, ...readOrders()]);
  return order;
}

export function confirmMarketplaceOrderPayment(orderId: string, txId: string): MarketplaceOrder | null {
  const orders = readOrders();
  const index = orders.findIndex((order) => order.id === orderId);
  if (index < 0) return null;

  const updated: MarketplaceOrder = {
    ...orders[index],
    status: 'paid',
    txId,
    paymentError: undefined,
    updatedAt: new Date().toISOString(),
  };
  orders[index] = updated;
  writeOrders(orders);
  return updated;
}

export function failMarketplaceOrderPayment(orderId: string, error: string): MarketplaceOrder | null {
  const orders = readOrders();
  const index = orders.findIndex((order) => order.id === orderId);
  if (index < 0) return null;

  const updated: MarketplaceOrder = {
    ...orders[index],
    status: 'pending_payment',
    paymentError: error,
    updatedAt: new Date().toISOString(),
  };
  orders[index] = updated;
  writeOrders(orders);
  return updated;
}

export function cancelMarketplaceOrder(orderId: string): MarketplaceOrder | null {
  const orders = readOrders();
  const index = orders.findIndex((order) => order.id === orderId);
  if (index < 0) return null;
  if (orders[index].status !== 'pending_payment') return orders[index];

  const updated: MarketplaceOrder = {
    ...orders[index],
    status: 'cancelled',
    updatedAt: new Date().toISOString(),
  };
  orders[index] = updated;
  writeOrders(orders);
  return updated;
}

export function confirmOrderPickupWithQr(orderId: string, qrCode: string): MarketplaceOrder | null {
  const orders = readOrders();
  const index = orders.findIndex((order) => order.id === orderId);
  if (index < 0) return null;

  const order = orders[index];
  if (order.status !== 'paid') return null;
  if (!qrCode || qrCode?.trim().length < 4) return null;

  const updated: MarketplaceOrder = {
    ...order,
    qrPickupCode: qrCode?.trim(),
    qrPickupValidated: true,
    pickupConfirmedAt: new Date().toISOString(),
    pickupConfirmedBy: order.buyerUsername,
    updatedAt: new Date().toISOString(),
  };
  orders[index] = updated;
  writeOrders(orders);
  return updated;
}

export function updateMarketplaceOrderStatus(orderId: string, status: MarketplaceOrderStatus): MarketplaceOrder | null {
  const orders = readOrders();
  const index = orders.findIndex((order) => order.id === orderId);
  if (index < 0) return null;

  const updated: MarketplaceOrder = {
    ...orders[index],
    status,
    updatedAt: new Date().toISOString(),
  };
  orders[index] = updated;
  writeOrders(orders);
  return updated;
}

// ============================================================================
// VISIBILITÀ ANNUNCIO (da v0.0 VisibilityManager.js)
// Acquisto visibilità: STANDARD (base) → PREMIUM_ILLUMINATO (1/2/4 sett Pi)
// Ban commerciale: OFF_SPENTO 99 anni
// ============================================================================

export type VisibilityDuration = '1_week' | '2_weeks' | '4_weeks';
export type CommercialBanDuration = '99_years';

export interface VisibilityPurchaseRequest {
  listingId: string;
  buyerUsername: string;
  duration: VisibilityDuration;
  pricePi: number;
}

export interface VisibilityPurchaseResult {
  success: boolean;
  visibilityLevel?: ListingVisibilityLevel;
  expiresAt?: string;
  txId?: string;
  error?: string;
}

const VISIBILITY_PRICES: Record<VisibilityDuration, number> = {
  '1_week': 5,
  '2_weeks': 9,
  '4_weeks': 15,
};

const VISIBILITY_DURATION_MS: Record<VisibilityDuration, number> = {
  '1_week': 7 * 24 * 60 * 60 * 1000,
  '2_weeks': 14 * 24 * 60 * 60 * 1000,
  '4_weeks': 28 * 24 * 60 * 60 * 1000,
};

export async function purchaseListingVisibility(
  request: VisibilityPurchaseRequest,
  options: { sandbox?: boolean; requireLivePiBrowser?: boolean } = {}
): Promise<VisibilityPurchaseResult> {
  const pricePi = VISIBILITY_PRICES[request.duration];
  if (request.pricePi !== pricePi) {
    return { success: false, error: 'Prezzo visibilità non valido' };
  }

  const paymentRequest: PaymentItemRequest = {
    listingId: request.listingId,
    listingTitle: 'Acquisto visibilità PREMIUM_ILLUMINATO',
    sellerUsername: 'SYSTEM',
    buyerUsername: request.buyerUsername,
    itemPricePi: pricePi,
    isKmZeroPickup: false,
  };

  const payment = await executeH2WPayment(paymentRequest, options);
  if (!payment.success) {
    return { success: false, error: payment.error || 'Pagamento visibilità fallito' };
  }

  const expiresAt = new Date(Date.now() + VISIBILITY_DURATION_MS[request.duration]).toISOString();
  const visibilityLevel: ListingVisibilityLevel = 'PREMIUM_ILLUMINATO';

  try {
    await updateListingInCloud(request.listingId, {
      visibility_level: visibilityLevel,
      visibility_expires_at: expiresAt,
    });
  } catch (err: any) {
    console.error('[Visibility] Errore aggiornamento cloud:', err);
    return { success: false, error: 'Errore attivazione visibilità su cloud' };
  }

  return {
    success: true,
    visibilityLevel,
    expiresAt,
    txId: payment.txId,
  };
}

export async function executeCommercialBan(
  listingId: string,
  adminUsername: string,
  reason: string
): Promise<{ success: boolean; error?: string }> {
  if (!adminUsername) return { success: false, error: 'Admin non autenticato' };

  const expiresAt = new Date(Date.now() + 99 * 365 * 24 * 60 * 60 * 1000).toISOString();
  const visibilityLevel: ListingVisibilityLevel = 'OFF_SPENTO';

  try {
    await updateListingInCloud(listingId, {
      visibility_level: visibilityLevel,
      visibility_expires_at: expiresAt,
      ban_reason: reason,
      banned_by: adminUsername,
      banned_at: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('[CommercialBan] Errore aggiornamento cloud:', err);
    return { success: false, error: 'Errore ban commerciale su cloud' };
  }

  return { success: true };
}

// ============================================================================
// LOGISTICA ORDINE (integrazione orderLogisticsService)
// ============================================================================

export function createOrderWithLogistics(input: MarketplaceOrderInput) {
  const baseOrder = createMarketplaceOrder(input);
  return createOrderLogistics(baseOrder as unknown as Order);
}

export function updateOrderLogistics(
  orderId: string,
  newStatus: 'pagato_in_preparazione' | 'spedito' | 'in_consegna' | 'completato_ritirato' | 'contestato',
  extra?: { carrier?: string; estimatedDelivery?: string; location?: string }
) {
  const orders = readOrders();
  const index = orders.findIndex((order) => order.id === orderId);
  if (index < 0) return null;

  const updated = updateLogisticsStatus(orders[index] as unknown as Order, newStatus, extra);
  orders[index] = updated as unknown as MarketplaceOrder;
  writeOrders(orders);
  return updated;
}

export function confirmOrderQRPickup(orderId: string, qrCode: string) {
  const orders = readOrders();
  const index = orders.findIndex((order) => order.id === orderId);
  if (index < 0) return null;

  const updated = confirmPickup(orders[index] as unknown as Order);
  if (!updated.qrPickupValidated) return null;

  orders[index] = updated as unknown as MarketplaceOrder;
  writeOrders(orders);
  return updated;
}