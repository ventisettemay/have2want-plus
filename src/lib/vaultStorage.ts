const VAULT_KEY = 'h2w_vault_seed';

function xorEncode(raw: string): string {
  const key = (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_VAULT_KEY) || VAULT_KEY;
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    out += String.fromCharCode(raw.charCodeAt(i) ^ key.charCodeAt(i % key.length));
  }
  return btoa(out);
}

function xorDecode(enc: string): string | null {
  try {
    const key = (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_VAULT_KEY) || VAULT_KEY;
    const raw = atob(enc);
    let out = '';
    for (let i = 0; i < raw.length; i++) {
      out += String.fromCharCode(raw.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    }
    return out;
  } catch {
    return null;
  }
}

export function vaultSet(slot: string, raw: string): void {
  try {
    window.localStorage.setItem(slot, xorEncode(raw));
  } catch {}
}

export function vaultGet(slot: string): string | null {
  try {
    const enc = window.localStorage.getItem(slot);
    if (!enc) return null;
    return xorDecode(enc);
  } catch {
    return null;
  }
}

export function vaultRemove(slot: string): void {
  try {
    window.localStorage.removeItem(slot);
  } catch {}
}

export function vaultSetSession(slot: string, raw: string): void {
  try {
    sessionStorage.setItem(slot, xorEncode(raw));
  } catch {}
}

export function vaultGetSession(slot: string): string | null {
  try {
    const enc = sessionStorage.getItem(slot);
    if (!enc) return null;
    return xorDecode(enc);
  } catch {
    return null;
  }
}

export function vaultRemoveSession(slot: string): void {
  try {
    sessionStorage.removeItem(slot);
  } catch {}
}
