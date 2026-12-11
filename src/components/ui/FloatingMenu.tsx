// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// FloatingMenu — Unico pulsante flottante discreto + pannello azioni pollice.
// Si chiude toccando fuori (overlay). Nessuna X rossa globale.
// ============================================================================
import React, { useState, useEffect, useRef } from 'react';
import { Menu, X } from 'lucide-react';

export interface MenuAction {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  accent?: string;
  danger?: boolean;
}

export interface FloatingMenuProps {
  actions: MenuAction[];
  /** Mostra/nasconde il bottone (es. solo pagine esterne) */
  enabled?: boolean;
}

export const FloatingMenu: React.FC<FloatingMenuProps> = ({ actions, enabled = true }) => {
  const [open, setOpen] = useState(false);

  if (!enabled) return null;

  return (
    <>
      {/* Overlay per chiusura touch-fuori */}
      {open && (
        <div
          className="fixed inset-0 z-[10000] bg-black/50 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Pannello azioni (bottom sheet pollice) */}
      {open && (
        <div className="fixed inset-x-0 bottom-0 z-[10001] bg-zinc-950/95 backdrop-blur border-t border-zinc-800 rounded-t-3xl p-4 pb-6 animate-in slide-in-from-bottom duration-200">
          <div className="max-w-5xl mx-auto">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-black uppercase tracking-wider text-zinc-400">Menu</span>
              <button
                onClick={() => setOpen(false)}
                className="w-11 h-11 rounded-full bg-zinc-900 text-zinc-300 flex items-center justify-center cursor-pointer"
                aria-label="Chiudi menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-[60vh] overflow-y-auto">
              {actions.map((a) => (
                <button
                  key={a.id}
                  onClick={() => { setOpen(false); a.onClick(); }}
                  className="min-h-[64px] rounded-2xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 flex flex-col items-center justify-center gap-1 p-2 cursor-pointer active:scale-95 transition-all"
                  style={a.accent ? { color: a.accent } : undefined}
                >
                  {a.icon && <span className="text-xl leading-none">{a.icon}</span>}
                  <span className={`text-[11px] font-bold text-center leading-tight ${a.danger ? 'text-red-300' : 'text-white'}`}>{a.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottone flottante discreto semitrasparente (sempre visibile, z-78, pointer-events attivi) */}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Apri menu"
        className={`fixed bottom-4 right-4 z-[10002] w-14 h-14 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/20 backdrop-blur border border-white/20 text-white shadow-2xl transition-all cursor-pointer pointer-events-auto ${
          open ? 'opacity-0 pointer-events-none' : 'opacity-80'
        }`}
        title="Menu azioni"
      >
        <Menu className="w-6 h-6" />
      </button>
    </>
  );
};

export default FloatingMenu;
