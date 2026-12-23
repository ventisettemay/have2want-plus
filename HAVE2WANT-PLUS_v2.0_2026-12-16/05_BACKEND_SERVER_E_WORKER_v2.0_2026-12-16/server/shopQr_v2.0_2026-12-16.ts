// QR della pagina pubblica del negozio: SVG deterministico dal solo indirizzo.
// Nessun dato personale entra nel codice: il payload è l'URL pubblico.

import qrcode from 'qrcode-generator';

const MAX_PAYLOAD_LENGTH = 512;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface QrSvgOptions {
  margin?: number;
  dark?: string;
  light?: string;
  title?: string;
}

export function renderQrSvg(payload: string, options: QrSvgOptions = {}): string {
  const text = String(payload ?? '').trim();
  if (!text) throw new Error('contenuto QR vuoto');
  if (text.length > MAX_PAYLOAD_LENGTH) throw new Error('contenuto QR troppo lungo');

  const margin = Math.max(0, Math.min(8, Math.round(options.margin ?? 2)));
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();

  const modules = qr.getModuleCount();
  const size = modules + margin * 2;
  const dark = options.dark || '#000000';
  const light = options.light || '#ffffff';

  let rects = '';
  for (let row = 0; row < modules; row += 1) {
    let col = 0;
    while (col < modules) {
      if (!qr.isDark(row, col)) {
        col += 1;
        continue;
      }
      let run = 1;
      while (col + run < modules && qr.isDark(row, col + run)) run += 1;
      rects += `<rect x="${col + margin}" y="${row + margin}" width="${run}" height="1"/>`;
      col += run;
    }
  }

  const title = options.title ? `<title>${escapeXml(options.title)}</title>` : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" ` +
    `shape-rendering="crispEdges" role="img">${title}` +
    `<rect width="${size}" height="${size}" fill="${light}"/>` +
    `<g fill="${dark}">${rects}</g></svg>`
  );
}

export function isQrPayloadAcceptable(payload: string): boolean {
  const text = String(payload ?? '').trim();
  return text.length > 0 && text.length <= MAX_PAYLOAD_LENGTH;
}
