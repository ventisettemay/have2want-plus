// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
/**
 * LanguageSelectorModal — Selettore lingua manuale.
 * Priorità assoluta sulla posizione. Opzione "Auto — Posizione / Pi Browser".
 * I nomi H2W 1.1 restano invariati.
 */
import React from 'react';
import { X, Globe, Check } from 'lucide-react';
import { useLanguage, SUPPORTED_LANGUAGES } from '@/lib/LanguageContext';

interface LanguageSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  inline?: boolean;
}

export default function LanguageSelectorModal({ isOpen, onClose, inline = false }: LanguageSelectorModalProps) {
  const { lang, selection, setLang, detectedLang } = useLanguage();
  if (!isOpen) return null;

  const content = (
    <div className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] text-white">
      <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-[#00ff66]" />
          <h3 className="text-sm font-black uppercase tracking-wider">Lingua</h3>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800 cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-3 overflow-y-auto space-y-1.5">
        {/* Opzione Auto */}
        <button
          onClick={() => { setLang('auto'); onClose(); }}
          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
            selection === 'auto'
              ? 'bg-[#00ff66]/20 border-[#00ff66]/50 text-[#00ff66]'
              : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
          }`}
        >
          <span className="flex items-center gap-2">
            <span className="text-base">🌍</span>
            <span>Auto — Posizione / Pi Browser</span>
          </span>
          {selection === 'auto' && <Check className="w-4 h-4" />}
        </button>
        {selection === 'auto' && (
          <p className="px-3 text-[10px] text-zinc-500">
            Lingua rilevata: {SUPPORTED_LANGUAGES.find((l) => l.code === detectedLang)?.label || detectedLang}
          </p>
        )}
        <div className="pt-1 mt-1 border-t border-zinc-800" />
        {SUPPORTED_LANGUAGES.map((l) => (
          <button
            key={l.code}
            onClick={() => { setLang(l.code); onClose(); }}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
              selection === l.code
                ? 'bg-[#00ff66]/20 border-[#00ff66]/50 text-[#00ff66]'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="text-base">{l.flag}</span>
              <span>{l.label}</span>
            </span>
            {selection === l.code && <Check className="w-4 h-4" />}
          </button>
        ))}
      </div>
    </div>
  );

  if (inline) {
    return <div className="animate-in fade-in duration-200">{content}</div>;
  }
  return (
    <div className="fixed inset-0 z-[10003] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      {content}
    </div>
  );
}