// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// AutoHideTabs — Linguette laterali/superiori a scomparsa.
// A riposo: sottile tacca sul bordo (area touch >= 44x44, z-50).
// Al tocco: si espandono grandi, ad alto contrasto (icona + testo + freccia).
// Si richiudono toccando fuori.
// ============================================================================
import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';

export interface TabConfig {
  id: string;
  label: string;
  icon?: React.ReactNode;
  color: string;
  onClick: () => void;
}

export interface AutoHideTabsProps {
  left?: TabConfig | null;
  right?: TabConfig | null;
  top?: TabConfig | null;
  enabled?: boolean;
}

type Side = 'left' | 'right' | 'top';

export const AutoHideTabs: React.FC<AutoHideTabsProps> = ({ left, right, top, enabled = true }) => {
  const [expanded, setExpanded] = useState<Side | null>(null);

  useEffect(() => {
    if (!expanded) return;
    const close = () => setExpanded(null);
    window.addEventListener('pointerdown', close, { passive: true });
    return () => window.removeEventListener('pointerdown', close);
  }, [expanded]);

  useEffect(() => {
    if (!expanded) return;
    const t = setTimeout(() => setExpanded(null), 5000);
    return () => clearTimeout(t);
  }, [expanded]);

  if (!enabled) return null;

  const renderTab = (side: Side, cfg: TabConfig | null | undefined) => {
    if (!cfg) return null;
    const isExp = expanded === side;
    const base = 'fixed z-[73] cursor-pointer transition-all duration-300 flex items-center justify-center shadow-2xl';
    if (side === 'left') {
      return (
        <button
          key="left"
          onClick={(e) => { e.stopPropagation(); setExpanded(isExp ? null : 'left'); if (isExp) cfg.onClick(); }}
          className={`${base} left-0 top-1/2 -translate-y-1/2 ${
            isExp ? 'h-16 w-40 rounded-r-2xl gap-2 px-3' : 'h-24 w-11 rounded-r-xl'
          }`}
          style={{ background: isExp ? `linear-gradient(to right, ${cfg.color}dd, ${cfg.color}88)` : `linear-gradient(to right, ${cfg.color}22, ${cfg.color}44)`, color: isExp ? '#0b0b0f' : cfg.color, borderRight: `2px solid ${cfg.color}` }}
          title={cfg.label}
          aria-label={cfg.label}
        >
          {isExp ? (
            <>
              <ChevronLeft className="w-5 h-5" />
              {cfg.icon}
              <span className="text-sm font-black whitespace-nowrap">{cfg.label}</span>
            </>
          ) : (
            <span className="w-1.5 h-10 rounded-full" style={{ background: cfg.color }} />
          )}
        </button>
      );
    }
    if (side === 'right') {
      return (
        <button
          key="right"
          onClick={(e) => { e.stopPropagation(); setExpanded(isExp ? null : 'right'); if (isExp) cfg.onClick(); }}
          className={`${base} right-0 top-1/2 -translate-y-1/2 ${
            isExp ? 'h-16 w-40 rounded-l-2xl gap-2 px-3' : 'h-24 w-11 rounded-l-xl'
          }`}
          style={{ background: isExp ? `linear-gradient(to left, ${cfg.color}dd, ${cfg.color}88)` : `linear-gradient(to left, ${cfg.color}22, ${cfg.color}44)`, color: isExp ? '#0b0b0f' : cfg.color, borderLeft: `2px solid ${cfg.color}` }}
          title={cfg.label}
          aria-label={cfg.label}
        >
          {isExp ? (
            <>
              <span className="text-sm font-black whitespace-nowrap">{cfg.label}</span>
              {cfg.icon}
              <ChevronRight className="w-5 h-5" />
            </>
          ) : (
            <span className="w-1.5 h-10 rounded-full" style={{ background: cfg.color }} />
          )}
        </button>
      );
    }
    // top
    return (
      <button
        key="top"
        onClick={(e) => { e.stopPropagation(); setExpanded(isExp ? null : 'top'); if (isExp) cfg.onClick(); }}
        className={`${base} top-0 left-1/2 -translate-x-1/2 ${
          isExp ? 'h-14 w-44 rounded-b-2xl gap-2 px-3' : 'h-11 w-16 rounded-b-xl'
        }`}
        style={{ background: isExp ? `linear-gradient(to bottom, ${cfg.color}dd, ${cfg.color}88)` : `linear-gradient(to bottom, ${cfg.color}22, ${cfg.color}44)`, color: isExp ? '#0b0b0f' : cfg.color, borderBottom: `2px solid ${cfg.color}` }}
        title={cfg.label}
        aria-label={cfg.label}
      >
        {isExp ? (
          <>
            {cfg.icon}
            <span className="text-sm font-black whitespace-nowrap">{cfg.label}</span>
            <ChevronDown className="w-5 h-5" />
          </>
        ) : (
          <span className="h-1.5 w-8 rounded-full" style={{ background: cfg.color }} />
        )}
      </button>
    );
  };

  return (
    <>
      {renderTab('left', left)}
      {renderTab('right', right)}
      {renderTab('top', top)}
    </>
  );
};

export default AutoHideTabs;