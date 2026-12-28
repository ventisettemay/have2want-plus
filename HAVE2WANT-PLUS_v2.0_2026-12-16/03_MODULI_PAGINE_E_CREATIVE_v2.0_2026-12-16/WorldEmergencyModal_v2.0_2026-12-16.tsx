import React, { useState, useEffect } from 'react';
import { PhoneCall, ExternalLink, X, Globe2, Lock } from 'lucide-react';
import {
  WORLD_EMERGENCY_SERVICES,
  CountryEmergencyNumbers,
  getEmergencyServicesForCountry
} from '@/lib/externalGatewayServices';
import PageHeader from './PageHeader';
import PageLogo from './PageLogo';
import DisappearingAdBanner from './DisappearingAdBanner';

type EmergencyArtKind = 'universal' | 'medical' | 'police' | 'fire' | 'helpline';

const EMERGENCY_ART_BG: Record<EmergencyArtKind, string> = {
  universal: 'bg-gradient-to-br from-red-500/30 to-red-950',
  medical: 'bg-gradient-to-br from-emerald-500/30 to-emerald-950',
  police: 'bg-gradient-to-br from-sky-500/30 to-sky-950',
  fire: 'bg-gradient-to-br from-amber-500/30 to-orange-950',
  helpline: 'bg-gradient-to-br from-purple-500/30 to-purple-950',
};

function EmergencyServiceArt({ kind }: { kind: EmergencyArtKind }) {
  return (
    <div className={`w-full h-full flex items-center justify-center ${EMERGENCY_ART_BG[kind]}`}>
      <svg viewBox="0 0 64 64" className="w-full h-full" role="img" aria-hidden="true" focusable="false">
        {kind === 'universal' && (
          <g>
            <path d="M32 12 V6" stroke="#fecaca" strokeWidth="3" strokeLinecap="round" />
            <path d="M18 30 a14 14 0 0 1 28 0" fill="none" stroke="#fecaca" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
            <path d="M11 30 a21 21 0 0 1 42 0" fill="none" stroke="#fecaca" strokeWidth="3" strokeLinecap="round" opacity="0.3" />
            <path d="M24 30 a8 8 0 0 1 16 0 Z" fill="#f8fafc" />
            <rect x="22" y="32" width="20" height="12" rx="3" fill="#f8fafc" />
            <rect x="26" y="35" width="12" height="3" rx="1.5" fill="#dc2626" />
            <rect x="19" y="46" width="26" height="4" rx="2" fill="#f8fafc" opacity="0.8" />
          </g>
        )}
        {kind === 'medical' && (
          <g>
            <rect x="22" y="20" width="9" height="4" rx="1" fill="#7dd3fc" />
            <rect x="6" y="26" width="40" height="18" rx="3" fill="#f8fafc" />
            <path d="M46 31 h6 a4 4 0 0 1 4 4 v9 h-10 Z" fill="#e2e8f0" />
            <rect x="49" y="34" width="6" height="6" rx="1" fill="#7dd3fc" />
            <rect x="6" y="38" width="40" height="3" fill="#dc2626" />
            <rect x="22" y="29" width="4" height="13" fill="#dc2626" />
            <rect x="17" y="34" width="14" height="4" fill="#dc2626" />
            <circle cx="17" cy="47" r="5.5" fill="#0f172a" />
            <circle cx="17" cy="47" r="2" fill="#94a3b8" />
            <circle cx="46" cy="47" r="5.5" fill="#0f172a" />
            <circle cx="46" cy="47" r="2" fill="#94a3b8" />
          </g>
        )}
        {kind === 'police' && (
          <g>
            <path d="M32 7 L54 14 V31 C54 43 44 52 32 57 C20 52 10 43 10 31 V14 Z" fill="#38bdf8" />
            <path d="M32 12 L49 17.5 V31 C49 40 41 47 32 51.5 C23 47 15 40 15 31 V17.5 Z" fill="#0369a1" />
            <path d="M32 20 l3.2 7.2 h7.8 l-6.3 4.8 2.6 7.8 -7.3 -4.8 -7.3 4.8 2.6 -7.8 -6.3 -4.8 h7.8 Z" fill="#f8fafc" />
          </g>
        )}
        {kind === 'fire' && (
          <g>
            <path d="M32 6 C36 15 46 21 46 33 C46 44 39 54 32 54 C25 54 18 44 18 33 C18 26 22 21 26 15 C26 23 29 26 32 29 C33 21 33 13 32 6 Z" fill="#f97316" />
            <path d="M32 27 C34 32 39 34 39 41 C39 47 36 51 32 51 C28 51 25 47 25 41 C25 37 28 34 29 30 C30 33 31 35 32 36 Z" fill="#fbbf24" />
          </g>
        )}
        {kind === 'helpline' && (
          <g>
            <path d="M32 53 C14 41 10 33 10 26 C10 18 16 13 22 13 C27 13 30 16 32 20 C34 16 37 13 42 13 C48 13 54 18 54 26 C54 33 50 41 32 53 Z" fill="#c084fc" />
            <path d="M24 22 a4 4 0 0 1 5.6 0 l2.2 2.2 a3.6 3.6 0 0 1 0 5.1 l-1.4 1.4 a15 15 0 0 0 5.9 5.9 l1.4 -1.4 a3.6 3.6 0 0 1 5.1 0 l2.2 2.2 a4 4 0 0 1 0 5.6 l-1.6 1.6 a6 6 0 0 1 -6.6 1 A26 26 0 0 1 22.3 30.3 a6 6 0 0 1 1 -6.6 Z" fill="#faf5ff" />
          </g>
        )}
      </svg>
    </div>
  );
}

interface WorldEmergencyModalProps {
  isOpen: boolean;
  onClose?: () => void;
  defaultCountryCode?: string;
  embedded?: boolean;
}

export default function WorldEmergencyModal({
  isOpen,
  onClose,
  defaultCountryCode = 'GLOBAL',
  embedded = false,
}: WorldEmergencyModalProps) {
  const resolveCode = (raw?: string) => {
    const upper = String(raw || '').trim().toUpperCase();
    return WORLD_EMERGENCY_SERVICES[upper] ? upper : 'DEFAULT';
  };

  const [selectedCountryCode, setSelectedCountryCode] = useState(() => resolveCode(defaultCountryCode));

  useEffect(() => {
    if (isOpen || embedded) {
      setSelectedCountryCode(resolveCode(defaultCountryCode));
    }
  }, [isOpen, embedded, defaultCountryCode]);

  if (!isOpen && !embedded) return null;

  const activeServices: CountryEmergencyNumbers =
    selectedCountryCode === 'DEFAULT'
      ? WORLD_EMERGENCY_SERVICES.DEFAULT
      : getEmergencyServicesForCountry(selectedCountryCode);

  const emergencyEntries = Object.entries(WORLD_EMERGENCY_SERVICES);

  return (
    <div
      className={
        embedded
          ? 'w-full h-full flex items-start sm:items-center justify-center p-3 sm:p-6 bg-black overflow-y-auto font-sans'
          : 'fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in font-sans'
      }
    >
      <div
        className={
          embedded
            ? 'w-full max-w-2xl bg-black border-0 overflow-hidden flex flex-col'
            : 'w-full max-w-lg bg-zinc-950 border-0 overflow-hidden flex flex-col max-h-[90vh]'
        }
      >
        {embedded && (
          <div className="px-4 pt-3 pb-1">
            <PageLogo page="soccorso" />
          </div>
        )}

        {/* Header essenziale */}
        {!embedded && (
          <div className="px-4 py-3 border-0 flex items-center justify-between gap-2">
            <PageHeader icon={<PhoneCall className="w-5 h-5 text-red-400" />} title="Numeri Utili & Emergenze" className="p-0" />
            {onClose && (
              <button
                onClick={onClose}
                className="w-8 h-8 bg-transparent border-0 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Selettore Nazione (36+ Paesi + Standard Internazionale 112) */}
        <div className="px-5 py-2.5 bg-zinc-950 border-0 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-400 flex items-center gap-1.5 whitespace-nowrap font-medium">
            <Globe2 className="w-3.5 h-3.5 text-sky-400" /> Nazione:
          </span>
          <select
            value={selectedCountryCode}
            onChange={(e) => setSelectedCountryCode(e.target.value)}
            className="flex-1 bg-zinc-900 border-0 text-slate-100 text-xs font-semibold px-3 py-2 focus:outline-none cursor-pointer"
          >
            {emergencyEntries.map(([key, item]) => (
              <option key={key} value={key}>
                {item.flag} {item.countryName} ({item.universalEmergency})
              </option>
            ))}
          </select>
        </div>

        {/* Elenco Numeri a Chiamata Diretta tel: */}
        <div className="p-5 space-y-3 overflow-y-auto flex-1">
          <DisappearingAdBanner placement="soccorso" />

          {/* Emergenza Generale Unica: illustrazione e numero entrambi a chiamata diretta */}
          <div className="group flex items-center gap-3 p-4 rounded-xl bg-red-950/35 hover:bg-red-950/55 border-0 transition-colors">
            <a
              href={`tel:${activeServices.universalEmergency}`}
              title={`Chiama ${activeServices.universalEmergency} — Emergenza Generale Unica`}
              aria-label={`Chiama ${activeServices.universalEmergency} — Emergenza Generale Unica`}
              className="w-16 h-16 rounded-2xl overflow-hidden shrink-0 block cursor-pointer transition-transform group-hover:scale-105"
            >
              <EmergencyServiceArt kind="universal" />
            </a>
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-bold text-white group-hover:text-red-300">
                Emergenza Generale Unica ({activeServices.universalEmergency})
              </h4>
              <p className="text-xs text-slate-400">Polizia, Ambulanza, Vigili del Fuoco ({activeServices.countryName})</p>
            </div>
            <a
              href={`tel:${activeServices.universalEmergency}`}
              title={`Chiama ${activeServices.universalEmergency}`}
              aria-label={`Chiama ${activeServices.universalEmergency}`}
              className="px-3 py-1.5 rounded-lg bg-red-500 text-slate-950 text-xs font-black flex items-center gap-1 shrink-0"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>{activeServices.universalEmergency}</span>
            </a>
          </div>

          {/* Soccorso Sanitario / Ambulanza: illustrazione e numero entrambi a chiamata diretta */}
          <div className="group flex items-center gap-3 p-3.5 rounded-xl bg-zinc-950 hover:bg-zinc-900 border-0 transition-colors">
            <a
              href={`tel:${activeServices.medicalEmergency}`}
              title={`Chiama ${activeServices.medicalEmergency} — Soccorso Sanitario / Ambulanza`}
              aria-label={`Chiama ${activeServices.medicalEmergency} — Soccorso Sanitario / Ambulanza`}
              className="w-16 h-16 rounded-2xl overflow-hidden shrink-0 block cursor-pointer transition-transform group-hover:scale-105"
            >
              <EmergencyServiceArt kind="medical" />
            </a>
            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-bold text-slate-200">
                Soccorso Sanitario / Ambulanza ({activeServices.medicalEmergency})
              </h4>
              <p className="text-[11px] text-slate-400">Pronto intervento medico 24/7</p>
            </div>
            <a
              href={`tel:${activeServices.medicalEmergency}`}
              title={`Chiama ${activeServices.medicalEmergency}`}
              aria-label={`Chiama ${activeServices.medicalEmergency}`}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-xs font-black flex items-center gap-1 shrink-0"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>{activeServices.medicalEmergency}</span>
            </a>
          </div>

          {/* Polizia / Carabinieri: illustrazione e numero entrambi a chiamata diretta */}
          <div className="group flex items-center gap-3 p-3.5 rounded-xl bg-zinc-950 hover:bg-zinc-900 border-0 transition-colors">
            <a
              href={`tel:${activeServices.police}`}
              title={`Chiama ${activeServices.police} — Polizia / Carabinieri`}
              aria-label={`Chiama ${activeServices.police} — Polizia / Carabinieri`}
              className="w-16 h-16 rounded-2xl overflow-hidden shrink-0 block cursor-pointer transition-transform group-hover:scale-105"
            >
              <EmergencyServiceArt kind="police" />
            </a>
            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-bold text-slate-200">
                Polizia / Carabinieri ({activeServices.police})
              </h4>
              <p className="text-[11px] text-slate-400">Sicurezza pubblica e ordine</p>
            </div>
            <a
              href={`tel:${activeServices.police}`}
              title={`Chiama ${activeServices.police}`}
              aria-label={`Chiama ${activeServices.police}`}
              className="px-3 py-1.5 rounded-lg bg-sky-500/15 text-sky-300 text-xs font-black flex items-center gap-1 shrink-0"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>{activeServices.police}</span>
            </a>
          </div>

          {/* Vigili del Fuoco: illustrazione e numero entrambi a chiamata diretta */}
          <div className="group flex items-center gap-3 p-3.5 rounded-xl bg-zinc-950 hover:bg-zinc-900 border-0 transition-colors">
            <a
              href={`tel:${activeServices.firefighters}`}
              title={`Chiama ${activeServices.firefighters} — Vigili del Fuoco`}
              aria-label={`Chiama ${activeServices.firefighters} — Vigili del Fuoco`}
              className="w-16 h-16 rounded-2xl overflow-hidden shrink-0 block cursor-pointer transition-transform group-hover:scale-105"
            >
              <EmergencyServiceArt kind="fire" />
            </a>
            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-bold text-slate-200">
                Vigili del Fuoco ({activeServices.firefighters})
              </h4>
              <p className="text-[11px] text-slate-400">Soccorso tecnico urgente, incendi e allagamenti</p>
            </div>
            <a
              href={`tel:${activeServices.firefighters}`}
              title={`Chiama ${activeServices.firefighters}`}
              aria-label={`Chiama ${activeServices.firefighters}`}
              className="px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-300 text-xs font-black flex items-center gap-1 shrink-0"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>{activeServices.firefighters}</span>
            </a>
          </div>

          {/* Centro Antiviolenza & Ascolto: illustrazione e numero entrambi a chiamata diretta */}
          <div className="group flex items-center gap-3 p-3.5 rounded-xl bg-purple-950/25 hover:bg-purple-950/40 border-0 transition-colors">
            <a
              href={`tel:${activeServices.crisisOrWomenHelpline}`}
              title={`Chiama ${activeServices.crisisOrWomenHelpline} — Centro Antiviolenza & Ascolto`}
              aria-label={`Chiama ${activeServices.crisisOrWomenHelpline} — Centro Antiviolenza & Ascolto`}
              className="w-16 h-16 rounded-2xl overflow-hidden shrink-0 block cursor-pointer transition-transform group-hover:scale-105"
            >
              <EmergencyServiceArt kind="helpline" />
            </a>
            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-bold text-purple-200">
                Centro Antiviolenza & Ascolto ({activeServices.crisisOrWomenHelpline})
              </h4>
              <p className="text-[11px] text-purple-300/70">Numero gratuito, anonimo e protetto</p>
            </div>
            <a
              href={`tel:${activeServices.crisisOrWomenHelpline}`}
              title={`Chiama ${activeServices.crisisOrWomenHelpline}`}
              aria-label={`Chiama ${activeServices.crisisOrWomenHelpline}`}
              className="px-3 py-1.5 rounded-lg bg-purple-500/15 text-purple-300 text-xs font-black flex items-center gap-1 shrink-0"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>{activeServices.crisisOrWomenHelpline}</span>
            </a>
          </div>

          {/* Collegamento esterno UFFICIALE Protezione Civile / Portale Emergenze */}
          <div className="pt-2">
            <a
              href={activeServices.officialEmergencyPortal}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-900 text-slate-300 hover:text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors border-0"
            >
              <span>Portale Istituzionale di Emergenza Ufficiale</span>
              <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
            </a>
          </div>
        </div>

        {/* Footer Privacy */}
        <div className="p-3.5 bg-black border-t border-zinc-900 text-center">
          <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
            <Lock className="w-3 h-3 text-emerald-400" /> Chiamata telefonica diretta nativa gestita dalla tua SIM. Nessun dato registrato.
          </p>
        </div>
      </div>
    </div>
  );
}
