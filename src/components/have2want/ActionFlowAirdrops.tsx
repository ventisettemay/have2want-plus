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
            placeholder="https://developers.minepi.com/..."
            className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-white text-xs focus:border-emerald-400 focus:outline-none"
          />
          <button onClick={addCampaign} className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold cursor-pointer">
            Verifica
          </button>
        </div>
        {error && (
          <div className="flex items-center gap-1.5 text-[11px] text-red-300">
            <Ban className="w-3.5 h-3.5" /> {error}
          </div>
        )}
      </div>

      {/* Lista campagne certificate */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {campaigns.map((c) => (
          <div key={c.id} className="relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-zinc-950">
            <div className="relative h-24 w-full overflow-hidden">
              {c.image && <img src={c.image} alt="" loading="lazy" className="w-full h-full object-cover opacity-60" />}
              <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 to-transparent" />
              <span className="absolute top-2 left-2 flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/20 backdrop-blur text-[9px] font-black text-emerald-300 border border-emerald-500/40">
                <CheckCircle2 className="w-3 h-3" /> Certificato
              </span>
            </div>
            <div className="p-3 space-y-1">
              <div className="text-sm font-black text-white">{c.name}</div>
              <div className="text-[11px] text-zinc-400">{c.project} · {c.reward}</div>
              <a href={c.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1 w-full px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold border border-white/20 cursor-pointer">
                <ExternalLink className="w-3.5 h-3.5" /> Apri campagna
              </a>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-1.5 text-[10px] text-zinc-500">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
        <span>{campaigns.length} campagne ufficiali verificate · blocco link non certificati attivo</span>
      </div>
    </div>
  );
};

export default ActionFlowAirdrops;