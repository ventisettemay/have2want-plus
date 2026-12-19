import crypto from 'crypto';

export function randomHex(byteLength = 8): string {
  return crypto.randomBytes(byteLength).toString('hex');
}

export function secureId(prefix: string): string {
  return `${prefix}_${Date.now()}_${randomHex(6)}`;
}

export function secureRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new RangeError('maxExclusive deve essere un intero maggiore di zero.');
  }
  return crypto.randomInt(maxExclusive);
}

export function shuffleInPlace<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = secureRandomInt(i + 1);
    const swap = items[i];
    items[i] = items[j];
    items[j] = swap;
  }
  return items;
}
