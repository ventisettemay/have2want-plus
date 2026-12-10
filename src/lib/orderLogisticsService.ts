// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// HAVE2WANT - ORDER LOGISTICS SERVICE
// Tracking H2W-IT-XXXX, QR KM0_PICKUP_VERIFICATION, stati logistica
// ============================================================================

import { Order } from '@/types';

export type LogisticsStatus = 
  | 'in_attesa_pagamento'
  | 'pagato_in_preparazione'
  | 'spedito'
  | 'in_consegna'
  | 'completato_ritirato'
  | 'contestato';

export interface TrackingInfo {
  trackingNumber: string;           // H2W-IT-XXXXXXXX
  carrier?: string;
  estimatedDelivery?: string;
  currentLocation?: string;
  events: TrackingEvent[];
}

export interface TrackingEvent {
  timestamp: string;
  status: string;
  location?: string;
  description: string;
}

export interface QRVerificationResult {
  valid: boolean;
  orderId: string;
  pickupCode: string;
  message: string;
}

const TRACKING_PREFIX = 'H2W-IT-';
const QR_PREFIX = 'KM0_PICKUP_VERIFICATION_';

function generateTrackingNumber(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${TRACKING_PREFIX}${timestamp}${random}`;
}

function generateQRPickupCode(orderId: string): string {
  const shortId = orderId.slice(-8).toUpperCase();
  const timestamp = Date.now().toString(36).toUpperCase().slice(-6);
  return `${QR_PREFIX}${shortId}_${timestamp}`;
}

export function createOrderLogistics(order: Order): Order {
  const trackingNumber = generateTrackingNumber();
  const qrPickupCode = generateQRPickupCode(order.id);
  
  return {
    ...order,
    trackingNumber,
    qrPickupCode,
    qrPickupValidated: false,
    status: 'in_attesa_pagamento' as LogisticsStatus,
    updatedAt: new Date().toISOString(),
  };
}

export function updateLogisticsStatus(
  order: Order, 
  newStatus: LogisticsStatus,
  extra?: { carrier?: string; estimatedDelivery?: string; location?: string }
): Order {
  const events: TrackingEvent[] = order.trackingNumber ? [{
    timestamp: new Date().toISOString(),
    status: newStatus,
    location: extra?.location,
    description: getStatusDescription(newStatus),
  }] : [];

  return {
    ...order,
    status: newStatus,
    carrier: extra?.carrier ?? order.carrier,
    estimatedDelivery: extra?.estimatedDelivery ?? order.estimatedDelivery,
    currentLocation: extra?.location ?? order.currentLocation,
    trackingEvents: [...(order.trackingEvents || []), ...events],
    updatedAt: new Date().toISOString(),
  };
}

function getStatusDescription(status: LogisticsStatus): string {
  switch (status) {
    case 'in_attesa_pagamento': return 'In attesa di pagamento';
    case 'pagato_in_preparazione': return 'Pagato - In preparazione';
    case 'spedito': return 'Spedito';
    case 'in_consegna': return 'In consegna';
    case 'completato_ritirato': return 'Completato - Ritirato';
    case 'contestato': return 'Contestato';
  }
}

export function validateQRPickup(qrCode: string, order: Order): QRVerificationResult {
  const expectedPrefix = QR_PREFIX;
  
  if (!qrCode.startsWith(expectedPrefix)) {
    return { valid: false, orderId: order.id, pickupCode: qrCode, message: 'Codice QR non valido' };
  }
  
  if (order.qrPickupCode !== qrCode) {
    return { valid: false, orderId: order.id, pickupCode: qrCode, message: 'Codice non corrispondente all\'ordine' };
  }
  
  if (order.qrPickupValidated) {
    return { valid: false, orderId: order.id, pickupCode: qrCode, message: 'Codice già utilizzato' };
  }
  
  if (order.status !== 'in_consegna' && order.status !== 'spedito') {
    return { valid: false, orderId: order.id, pickupCode: qrCode, message: 'Ordine non pronto per il ritiro' };
  }
  
  return { valid: true, orderId: order.id, pickupCode: qrCode, message: 'Ritiro confermato' };
}

export function confirmPickup(order: Order): Order {
  if (!order.qrPickupCode || order.qrPickupValidated) return order;
  
  return {
    ...order,
    status: 'completato_ritirato',
    qrPickupValidated: true,
    updatedAt: new Date().toISOString(),
    trackingEvents: [
      ...(order.trackingEvents || []),
      {
        timestamp: new Date().toISOString(),
        status: 'completato_ritirato',
        description: 'Ritiro confermato via QR code KM0',
      }
    ],
  };
}

export function getLogisticsSummary(order: Order): string {
  const statusLabels: Record<LogisticsStatus, string> = {
    in_attesa_pagamento: '⏳ In attesa pagamento',
    pagato_in_preparazione: '📦 Pagato - In preparazione',
    spedito: '🚚 Spedito',
    in_consegna: '📮 In consegna',
    completato_ritirato: '✅ Completato - Ritirato',
    contestato: '⚠️ Contestato',
  };
  
  const label = statusLabels[order.status] || order.status;
  const tracking = order.trackingNumber ? ` | Tracking: ${order.trackingNumber}` : '';
  const km0 = order.isKmZeroPickup ? ' | KM0' : '';
  
  return `${label}${tracking}${km0}`;
}

export function isShippable(order: Order): boolean {
  return order.status === 'pagato_in_preparazione' && !order.isKmZeroPickup;
}

export function isReadyForPickup(order: Order): boolean {
  return order.isKmZeroPickup && (order.status === 'spedito' || order.status === 'in_consegna') && !order.qrPickupValidated;
}