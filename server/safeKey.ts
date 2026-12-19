const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function safeKey(id: unknown): string | null {
  const key = String(id ?? '').trim();
  if (!key || FORBIDDEN_KEYS.has(key)) return null;
  return key;
}

export function hasOwn(obj: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

export function nullProto<T>(source?: Record<string, T> | null): Record<string, T> {
  const out: Record<string, T> = Object.create(null);
  if (!source) return out;
  for (const [rawKey, value] of Object.entries(source)) {
    const key = safeKey(rawKey);
    if (key) out[key] = value;
  }
  return out;
}
