// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// PresetBar — Barra di modelli visivi + Template di contenuto (testo/prompt).
// Riutilizzata da VideoCreator, CreativeStudio, DefiancePulseHub, BusinessSponsorModal.
// ============================================================================
import React from 'react';
import { Sparkles, FileText, Zap } from 'lucide-react';
import { presetsFor, VisualPreset, PresetCategory, ContentTemplate, getContentTemplate, contentTemplatesForTag, CONTENT_TEMPLATES } from '@/config/creativePresets';

export interface PresetBarProps {
  category: PresetCategory;
  activeId?: string | null;
  onSelect: (preset: VisualPreset) => void;
  title?: string;
  /** Callback per selezione template contenuto (opzionale) */
  onSelectContentTemplate?: (template: ContentTemplate) => void;
  /** Mostra sezione template contenuto */
  showContentTemplates?: boolean;
  /** Filtro tag per template contenuto */
  contentTagFilter?: string;
}

export const PresetBar: React.FC<PresetBarProps> = ({
  category,
  activeId,
  onSelect,
  title = 'Modelli predefiniti',
  onSelectContentTemplate,
  showContentTemplates = true,
  contentTagFilter,
}) => {
  const presets = presetsFor(category);
  const contentTemplates = showContentTemplates
    ? (contentTagFilter ? contentTemplatesForTag(contentTagFilter) : CONTENT_TEMPLATES)
    : [];

  return (
    <div className="space-y-2">
      {/* Preset Visivi */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-[10px] uppercase font-black tracking-wider text-zinc-400">
          <Sparkles className="w-3 h-3 text-amber-400" />
          <span>{title} (Visivo)</span>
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

      {/* Template Contenuto (Testo/Prompt) */}
      {showContentTemplates && contentTemplates.length > 0 && onSelectContentTemplate && (
        <div className="space-y-1.5 border-t border-zinc-800 pt-2">
          <div className="flex items-center gap-1.5 text-[10px] uppercase font-black tracking-wider text-zinc-400">
            <FileText className="w-3 h-3 text-amber-400" />
            <span>Template Contenuto (Testo/Prompt)</span>
            <Zap className="w-3 h-3 text-amber-400" />
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {contentTemplates.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectContentTemplate(t)}
                className="shrink-0 flex flex-col items-center gap-1 px-3 py-2 rounded-xl text-[10px] font-bold border bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-amber-500/50 hover:text-amber-300 cursor-pointer transition-all min-w-[100px]"
                title={t.description}
              >
                <span className="text-lg">{t.icon}</span>
                <span className="whitespace-nowrap text-center">{t.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// Esporta anche CONTENT_TEMPLATES per uso diretto
export { CONTENT_TEMPLATES, getContentTemplate, contentTemplatesForTag } from '@/config/creativePresets';

export default PresetBar;