import React from 'react';
import { ChevronDown, Plus } from 'lucide-react';

/** Eventi globali: la testata non li mostra più, i comandi vivono dentro la categoria aperta. */
export const OPEN_COUNTRY_SELECTOR_EVENT = 'h2w:open-country-selector';
export const OPEN_CREATE_LISTING_EVENT = 'h2w:create-listing';

interface CategoryActionBarProps {
  countryFlag?: string;
  countryLabel?: string;
  onOpenCountrySelector?: () => void;
  onCreateListing?: () => void;
}

/** Barra comandi interna alla categoria: Stato/Territorio e + Pubblica. */
export default function CategoryActionBar({
  countryFlag = '🌍',
  countryLabel = 'Scegli Stato',
  onOpenCountrySelector,
  onCreateListing,
}: CategoryActionBarProps) {
  const openCountry = () => {
    if (onOpenCountrySelector) {
      onOpenCountrySelector();
      return;
    }
    window.dispatchEvent(new Event(OPEN_COUNTRY_SELECTOR_EVENT));
  };

  const createListing = () => {
    if (onCreateListing) {
      onCreateListing();
      return;
    }
    window.dispatchEvent(new Event(OPEN_CREATE_LISTING_EVENT));
  };

  return (
    <div
      data-category-action-bar="true"
      className="flex items-center justify-between gap-2 rounded-xl bg-zinc-900/80 border border-zinc-800 px-2.5 py-1.5"
    >
      <button
        type="button"
        onClick={openCountry}
        className="flex items-center gap-1.5 min-w-0 text-[11px] font-black uppercase text-zinc-200 hover:text-[#00ff66] cursor-pointer"
        title="Scegli Stato / Territorio"
      >
        <span className="text-sm leading-none">{countryFlag}</span>
        <span className="truncate font-mono">{countryLabel}</span>
        <ChevronDown className="w-3 h-3 text-[#00ff66] shrink-0" />
      </button>

      <button
        type="button"
        onClick={createListing}
        className="flex items-center gap-1 text-xs font-black text-[#00ff66] hover:text-white cursor-pointer shrink-0"
        title="Pubblica un nuovo annuncio"
      >
        <Plus className="w-4 h-4 stroke-[3]" />
        <span>Pubblica</span>
      </button>
    </div>
  );
}
