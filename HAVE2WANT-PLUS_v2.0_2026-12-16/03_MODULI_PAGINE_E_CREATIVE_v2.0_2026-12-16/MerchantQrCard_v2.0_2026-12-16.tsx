import React, { useMemo, useState } from 'react';
import { Download, Link2, Printer, QrCode } from 'lucide-react';

interface MerchantQrCardProps {
  shopId?: string;
  shopName?: string;
}

// QR automatico dell'esercente: è l'indirizzo della pagina pubblica derivato da
// shop.id, quindi non richiede provisioning né crea duplicati.
export default function MerchantQrCard({ shopId, shopName }: MerchantQrCardProps) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const urls = useMemo(() => {
    const id = String(shopId || '').trim();
    if (!id || typeof window === 'undefined') return null;
    const origin = window.location.origin;
    return {
      page: `${origin}/negozio/${encodeURIComponent(id)}`,
      qr: `${origin}/api/shop/public/${encodeURIComponent(id)}/qr.svg`,
      fileName: `qr-negozio-${id.replace(/[^A-Za-z0-9_-]/g, '_')}`,
    };
  }, [shopId]);

  if (!urls) return null;

  const scaricaSvg = async () => {
    try {
      setError(null);
      const res = await fetch(urls.qr);
      if (!res.ok) throw new Error('QR non disponibile');
      const svg = await res.text();
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${urls.fileName}.svg`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    } catch {
      setError('Scaricamento non riuscito. Riprova.');
    }
  };

  const stampa = () => {
    const frame = document.createElement('iframe');
    frame.style.position = 'fixed';
    frame.style.right = '0';
    frame.style.bottom = '0';
    frame.style.width = '0';
    frame.style.height = '0';
    frame.style.border = '0';
    frame.srcdoc = `<!doctype html><html lang="it"><head><meta charset="utf-8" /><title>QR ${shopName || ''}</title>
<style>body{font-family:sans-serif;text-align:center;padding:24px}img{width:320px;height:320px}h1{font-size:18px}p{font-size:12px;word-break:break-all}</style>
</head><body><h1>${(shopName || 'Negozio').replace(/[<>&"]/g, '')}</h1><img src="${urls.qr}" alt="QR" /><p>${urls.page}</p></body></html>`;
    frame.onload = () => {
      try {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
      } catch {
        setError('Stampa non disponibile in questo browser.');
      }
      setTimeout(() => frame.remove(), 60000);
    };
    document.body.appendChild(frame);
  };

  const copiaLink = async () => {
    try {
      await navigator.clipboard.writeText(urls.page);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Copia non disponibile. Seleziona il link a mano.');
    }
  };

  return (
    <div className="p-4 rounded-xl bg-zinc-950 border-0 space-y-3">
      <div className="flex items-center gap-2">
        <QrCode className="w-4 h-4 text-[#00ff66]" />
        <span className="font-black text-[#00ff66] uppercase tracking-wider text-[11px]">
          QR della bottega
        </span>
      </div>

      <div className="flex items-center gap-4">
        <img
          src={urls.qr}
          alt={`Codice QR di ${shopName || 'negozio'}`}
          width={112}
          height={112}
          loading="lazy"
          className="w-28 h-28 bg-white rounded-lg shrink-0"
        />
        <div className="min-w-0 space-y-1">
          <p className="text-[11px] text-zinc-400 leading-snug">
            Chi inquadra questo codice apre la pagina pubblica del negozio, senza installare nulla.
          </p>
          <a
            href={urls.page}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] text-[#00ff66] break-all hover:underline"
          >
            {urls.page}
          </a>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={scaricaSvg}
          className="px-3 py-2 rounded-lg bg-[#00ff66] hover:bg-[#00e65c] text-black text-[11px] font-black flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Scarica QR</span>
        </button>
        <button
          type="button"
          onClick={stampa}
          className="px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-[11px] font-black flex items-center gap-1.5 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Stampa</span>
        </button>
        <button
          type="button"
          onClick={copiaLink}
          className="px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-100 text-[11px] font-black flex items-center gap-1.5 cursor-pointer"
        >
          <Link2 className="w-3.5 h-3.5" />
          <span>{copied ? 'Link copiato' : 'Copia link'}</span>
        </button>
      </div>

      {error && <p className="text-[11px] text-amber-300">{error}</p>}
    </div>
  );
}
