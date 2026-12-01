// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// PresetBar — Barra di modelli visivi predefiniti selezionabili con un tocco.
// Riutilizzata da VideoCreator, CreativeStudio, BusinessSponsorModal.
// ============================================================================
import React from 'react';
import { Sparkles } from 'lucide-react';
import { presetsFor, VisualPreset, PresetCategory } from '@/config/creativePresets';

export interface PresetBarProps {
  category: PresetCategory;
  activeId?: string | null;
  onSelect: (preset: VisualPreset) => void;
  title?: string;
}

export const PresetBar: React.FC<PresetBarProps> = ({ category, activeId, onSelect, title = 'Modelli predefiniti' }) => {
  const presets = presetsFor(category);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5 text-[10px] uppercase font-black tracking-wider text-zinc-400">
        <Sparkles className="w-3 h-3 text-amber-400" />
        <span>{title}</span>
      </div>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {presets.map((p) => {
          const active = activeId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelect(p)}
              className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-all ${
                active ? 'text-white border-white/40' : 'text-zinc-300 border-zinc-700 hover:border-zinc-500'
              }`}
              style={active ? { background: `linear-gradient(135deg, ${p.palette.accent}33, ${p.palette.bg})` } : { background: p.palette.bg }}
              title={p.label}
            >
              <span className="text-sm">{p.icon}</span>
              <span className="whitespace-nowrap">{p.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default PresetBar;