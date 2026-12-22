import React, { useEffect, useRef, useState } from 'react';

export interface RotatingDockItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  active?: boolean;
  accentColor?: string;
}

interface RotatingDockBarProps {
  items: RotatingDockItem[];
  rotateMs?: number;
  hideAfterMs?: number;
}

/**
 * Unica barra di navigazione delle pagine interne.
 * Nascosta di default: si apre al tocco sulla maniglia in basso, ruota da sola
 * di una voce per volta e si richiude dopo un periodo di inattivita'.
 */
export default function RotatingDockBar({
  items,
  rotateMs = 3500,
  hideAfterMs = 6000,
}: RotatingDockBarProps) {
  const [open, setOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || paused) return;
    const timer = window.setTimeout(() => setOpen(false), hideAfterMs);
    return () => window.clearTimeout(timer);
  }, [open, paused, hideAfterMs]);

  useEffect(() => {
    if (!open || paused || items.length < 2) return;
    const track = trackRef.current;
    if (!track) return;

    const interval = window.setInterval(() => {
      const first = track.firstElementChild as HTMLElement | null;
      const step = first ? first.offsetWidth + 8 : 96;
      const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
      track.scrollTo({ left: atEnd ? 0 : track.scrollLeft + step, behavior: 'smooth' });
    }, rotateMs);

    return () => window.clearInterval(interval);
  }, [open, paused, items.length, rotateMs]);

  if (items.length === 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 flex flex-col items-center pointer-events-none">
      {open && (
        <div
          ref={trackRef}
          id="rotating-dock-track"
          className="w-full overflow-x-auto no-scrollbar px-2 pb-1 flex items-stretch gap-2 pointer-events-auto"
          onTouchStart={() => setPaused(true)}
          onTouchEnd={() => setPaused(false)}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              id={item.id}
              onClick={() => {
                item.onClick();
                setOpen(false);
              }}
              className={`shrink-0 px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide cursor-pointer border-0 transition-colors ${
                item.active
                  ? 'bg-[#00ff66] text-black'
                  : 'bg-black/80 text-zinc-200 hover:text-[#00ff66]'
              }`}
              style={
                !item.active && item.accentColor
                  ? { boxShadow: `inset 2px 0 0 0 ${item.accentColor}` }
                  : undefined
              }
              title={item.label}
            >
              <span className="shrink-0 flex items-center" aria-hidden="true">
                {item.icon}
              </span>
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        id="rotating-dock-handle"
        aria-label={open ? 'Nascondi la barra' : 'Mostra la barra'}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="pointer-events-auto w-24 h-7 flex items-center justify-center bg-transparent border-0 cursor-pointer"
      >
        <span
          className={`w-10 h-1 rounded-full transition-colors ${
            open ? 'bg-[#00ff66]' : 'bg-white/25'
          }`}
        />
      </button>
    </div>
  );
}
