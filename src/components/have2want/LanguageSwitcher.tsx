import React from 'react';
import { Globe2 } from 'lucide-react';
import { LANGUAGES, getLanguage, setLanguage, useLanguage, type Language } from '@/lib/i18n';

interface LanguageSwitcherProps {
  className?: string;
  compact?: boolean;
}

/**
 * Cambio lingua: vale per tutte le pagine e resta memorizzato sul dispositivo.
 */
export default function LanguageSwitcher({ className = '', compact = false }: LanguageSwitcherProps) {
  const active = useLanguage();

  return (
    <div
      role="group"
      aria-label="Lingua / Language"
      data-language-switcher={active}
      className={`flex items-center gap-1 ${className}`}
    >
      <Globe2 className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
      {LANGUAGES.map((language) => (
        <button
          key={language.code}
          type="button"
          onClick={() => setLanguage(language.code)}
          aria-pressed={active === language.code}
          title={language.label}
          data-language-option={language.code}
          className={`px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider transition-colors cursor-pointer focus:outline-none ${
            active === language.code
              ? 'text-[#00ff66]'
              : 'text-zinc-500 hover:text-zinc-200'
          }`}
        >
          {compact ? language.code.toUpperCase() : language.label}
        </button>
      ))}
    </div>
  );
}

/** Lingua salvata sul dispositivo, utile fuori da React. */
export function currentLanguage(): Language {
  return getLanguage();
}
