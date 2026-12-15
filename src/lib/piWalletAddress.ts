// Validazione degli indirizzi pubblici Pi (Stellar StrKey, prefisso "G").
// Non è una regex: decodifica Base32 e verifica il checksum CRC16-XModem.

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const ACCOUNT_ID_VERSION_BYTE = 6 << 3; // 0x30 -> "G"
const PAYLOAD_LENGTH = 32;

function base32Decode(input: string): Uint8Array | null {
  let bits = 0;
  let value = 0;
  const out: number[] = [];

  for (const char of input) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >>> bits) & 0xff);
    }
  }
  // I bit residui devono essere zero (padding canonico)
  if (bits >= 5 || (value & ((1 << bits) - 1)) !== 0) return null;
  return new Uint8Array(out);
}

function crc16Xmodem(data: Uint8Array): number {
  let crc = 0x0000;
  for (const byte of data) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

/** True solo per un indirizzo pubblico Pi/Stellar valido (StrKey "G..."). */
export function isValidPiWalletAddress(address: unknown): boolean {
  if (typeof address !== 'string') return false;
  const value = address.trim();
  if (value.length !== 56 || value[0] !== 'G') return false;

  const decoded = base32Decode(value);
  if (!decoded || decoded.length !== 1 + PAYLOAD_LENGTH + 2) return false;
  if (decoded[0] !== ACCOUNT_ID_VERSION_BYTE) return false;

  const payload = decoded.subarray(0, 1 + PAYLOAD_LENGTH);
  const expected = crc16Xmodem(payload);
  const actual = decoded[1 + PAYLOAD_LENGTH] | (decoded[2 + PAYLOAD_LENGTH] << 8);
  return expected === actual;
}

/** Normalizza un indirizzo (trim) o restituisce null se non valido. */
export function normalizePiWalletAddress(address: unknown): string | null {
  if (!isValidPiWalletAddress(address)) return null;
  return String(address).trim();
}
