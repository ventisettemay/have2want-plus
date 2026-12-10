// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// ActionFlowAirdrops — Airdrop esterni CERTI e CERTIFICATI.
// - Solo campagne ufficiali verificate (allowlist domini).
// - Blocco dei link non certificati.
// - Avviso anti-scam sempre visibile.
// ============================================================================
import React, { useState } from 'react';
import { ShieldCheck, ShieldAlert, ExternalLink, Plus, CheckCircle2, Ban } from 'lucide-react';

export interface AirdropCampaign {
  id: string;
  name: string;
  project: string;
  url: string;
  verified: true;
  reward: string;
  image: string;
}

// Solo campagne ufficiali verificate (domini nella allowlist).
export const VERIFIED_AIRDROP_DOMAINS = ['minepi.com', 'pi.network', 'developers.minepi.com'];

export const VERIFIED_AIRDROPS: AirdropCampaign[] = [
  {
    id: 'pi_hackathon',
    name: 'Pi Hackathon Grants',
    project: 'Pi Network',
    url: 'https://developers.minepi.com',
    verified: true,
    reward: 'Grant ufficiali',
    image: 'https://images.unsplash.com/photo-1516245834790-cd03d72c3722?w=600&auto=format&fit=crop&q=70',
  },
  {
    id: 'pi_ecosystem',
    name: 'Pi Ecosystem Apps',
    project: 'Pi Network',
    url: 'https://minepi.com',
    verified: true,
    reward: 'Incentivi ecosistema',
    image: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=600&auto=format&fit=crop&q=70',
  },
];

export function isCertifiedAirdropUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:') return false;
    return VERIFIED_AIRDROP_DOMAINS.some((d) => u.hostname === d || u.hostname.endsWith('.' + d));
  } catch {
    return false;
  }
}

export const ActionFlowAirdrops: React.FC = () => {
  const [campaigns, setCampaigns] = useState<AirdropCampaign[]>(VERIFIED_AIRDROPS);
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const addCampaign = () => {
    setError(null);
    if (!input.trim()) { setError('Inserisci un URL.'); return; }
    if (!isCertifiedAirdropUrl(input)) {
      setError('Link NON certificato: bloccato. Sono ammessi solo domini ufficiali Pi Network.');
      return;
    }
    const name = input.trim();
    setCampaigns((prev) => [
      ...prev,
      {
        id: 'c_' + Date.now(),
        name: 'Campagna verificata',
        project: 'Pi Network',
        url: name,
        verified: true,
        reward: 'Ufficiale',
        image: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=600&auto=format&fit=crop&q=70',
      },
    ]);
    setInput('');
  };

  return (
    <div className="space-y-4">
      {/* Avviso anti-scam */}
      <div className="flex items-start gap-2 p-3 rounded-2xl bg-red-950/30 border border-red-500/40 text-red-200">
        <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
        <div className="text-[11px] leading-relaxed">
          <b>Avviso anti-scam.</b> Non inserire mai seed, password o chiavi private. HAVE2WANT non chiede credenziali.
          Solo campagne ufficiali verificate sono mostrate: i link non certificati vengono bloccati.
        </div>
      </div>

      {/* Form aggiunta con blocco */}
      <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
        <div className="flex items-center gap-1.5 text-[10px] uppercase font-black tracking-wider text-zinc-400">
          <Plus className="w-3.5 h-3.5 text-emerald-400" /> Aggiungi campagna (solo domini certificati)
        </div>
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addCampaign()}
            placeholder="https://developers.minepi.com/..."
            className="flex-1 px-3 py-2 rounded-xl text-[11px] bg-zinc-900 border border-zinc-800 focus:border-emerald-500 focus:outline-none text-white placeholder-zinc-500"
          />
          <button
            onClick={addCampaign}
            className="px-4 py-2 rounded-xl bg-emerald-500 text-black font-black text-[11px] hover:bg-emerald-600 active:scale-95"
          >
            Verifica e aggiungi
          </button>
        </div>
        {error && <p className="text-[10px] text-red-400">{error}</p>}
      </div>

      {/* Elenco campagne certificate */}
      <div className="space-y-2">
        {campaigns.map((c) => (
          <div
            key={c.id}
            className="flex items-center gap-3 p-3 rounded-2xl bg-zinc-950/80 border border-zinc-800"
          >
            <img src={c.image} alt={c.name} className="w-14 h-14 rounded-xl object-cover" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-black text-white truncate">{c.name}</span>
                <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  VERIFICATA
                </span>
              </div>
              <div className="text-[10px] text-zinc-400 truncate">{c.project}</div>
              <div className="text-[10px] text-emerald-300 truncate">{c.url}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-1 rounded text-[10px] font-black bg-zinc-800 text-zinc-200">{c.reward}</span>
              <a
                href={c.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                title="Apri campagna ufficiale"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ActionFlowAirdrops;
