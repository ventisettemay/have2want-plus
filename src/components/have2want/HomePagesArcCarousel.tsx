import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HOME_HORIZONTAL_INDEX, HORIZONTAL_PAGES } from '@/lib/invertedTNavigation';

// Le foto sono asset statici serviti da public/cards: non entrano nel grafo del
// bundle, quindi la HOME non le scarica finche' non servono (loading="lazy").
const ARC_IMAGE_BASE = '/cards';
const CARD_WIDTH = 135;
const CARD_HEIGHT = 170;
const CARD_GAP = 10;
const ARC_STEP = CARD_WIDTH + CARD_GAP;

export interface ArcCard {
  id: string;
  label: string;
  accentColor: string;
  targetIndex: number;
  src: string;
  srcSet: string;
}

// Le schede dell'arco sono le sole pagine orizzontali: i livelli verticali
// (Globo 3D, Geopolitico, Mappa 3D, Meteo Live) restano sulla rotaia a destra,
// cosi' ogni destinazione ha un solo comando.
export function buildArcCards(
  pages: typeof HORIZONTAL_PAGES = HORIZONTAL_PAGES,
  homeIndex: number = HOME_HORIZONTAL_INDEX
): ArcCard[] {
  return pages
    .filter((page) => page.index !== homeIndex)
    .map((page) => ({
      id: page.id,
      label: page.label,
      accentColor: page.accentColor,
      targetIndex: page.index,
      src: `${ARC_IMAGE_BASE}/${page.id}-400.webp`,
      srcSet: `${ARC_IMAGE_BASE}/${page.id}-400.webp 400w, ${ARC_IMAGE_BASE}/${page.id}-800.webp 800w`,
    }));
}

export function centerIndexFor(cards: ArcCard[], activePageIndex?: number): number {
  const found = cards.findIndex((card) => card.targetIndex === activePageIndex);
  return found >= 0 ? found : Math.floor((cards.length - 1) / 2);
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(query.matches);
    const onChange = () => setReduced(query.matches);
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);
  return reduced;
}

interface HomePagesArcCarouselProps {
  onSelectPage: (pageIndex: number) => void;
  activePageIndex?: number;
}

export default function HomePagesArcCarousel({
  onSelectPage,
  activePageIndex,
}: HomePagesArcCarouselProps) {
  const cards = useMemo<ArcCard[]>(() => buildArcCards(), []);
  const initialCenter = useMemo(
    () => centerIndexFor(cards, activePageIndex),
    [cards, activePageIndex]
  );
  const reduceMotion = usePrefersReducedMotion();

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [offsets, setOffsets] = useState<number[]>(() =>
    cards.map((_, index) => index - initialCenter)
  );

  const recompute = useCallback(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const rect = scroller.getBoundingClientRect();
    if (rect.width <= 0) return;
    const centerX = rect.left + rect.width / 2;
    setOffsets(
      cardRefs.current.slice(0, cards.length).map((button, index) => {
        if (!button) return index - initialCenter;
        const buttonRect = button.getBoundingClientRect();
        return (buttonRect.left + buttonRect.width / 2 - centerX) / ARC_STEP;
      })
    );
  }, [cards.length, initialCenter]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const target = cardRefs.current[initialCenter];
    if (!scroller || !target) return;
    scroller.scrollLeft = Math.max(0, target.offsetLeft - (scroller.clientWidth - CARD_WIDTH) / 2);
    recompute();
  }, [initialCenter, recompute]);

  useEffect(() => {
    const onResize = () => recompute();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [recompute]);

  const handleScroll = useCallback(() => {
    window.requestAnimationFrame(recompute);
  }, [recompute]);

  return (
    <div
      id="home-pages-arc-carousel"
      data-no-swipe="true"
      className="absolute left-0 right-0 z-30 pointer-events-none select-none"
      style={{ bottom: 'calc(48px + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="relative mx-auto w-full max-w-6xl pointer-events-auto">
        <div
          ref={scrollerRef}
          onScroll={handleScroll}
          role="list"
          aria-label="Pagine di HAVE2WANT"
          className="flex items-end gap-2.5 overflow-x-auto snap-x snap-mandatory touch-pan-x scrollbar-none px-[calc(50%-67.5px)] pt-3 pb-2"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {cards.map((card, index) => {
            const distance = Math.min(3.2, Math.abs(offsets[index] ?? index - initialCenter));
            const isActive = card.targetIndex === activePageIndex;
            const scale = reduceMotion ? 1 : Math.max(0.78, 0.94 - distance * 0.08);
            const drop = reduceMotion ? 0 : Math.min(18, distance * distance * 3.2);
            const opacity = isActive || distance < 0.5 ? 1 : Math.max(0.72, 0.96 - distance * 0.1);

            return (
              <button
                key={card.id}
                ref={(element) => {
                  cardRefs.current[index] = element;
                }}
                type="button"
                role="listitem"
                id={`home-arc-card-${card.id}`}
                aria-label={`Apri ${card.label}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectPage(card.targetIndex)}
                className="relative shrink-0 snap-center rounded-2xl overflow-hidden cursor-pointer border-2 bg-zinc-950 p-0 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00ff66]"
                style={{
                  width: CARD_WIDTH,
                  height: CARD_HEIGHT,
                  transform: `translateY(${drop.toFixed(1)}px) scale(${scale.toFixed(3)})`,
                  opacity: Number(opacity.toFixed(2)),
                  borderColor: isActive ? card.accentColor : 'rgba(255,255,255,0.26)',
                  boxShadow: isActive ? `0 0 18px ${card.accentColor}66` : undefined,
                }}
              >
                <img
                  src={card.src}
                  srcSet={card.srcSet}
                  sizes={`${CARD_WIDTH}px`}
                  alt=""
                  width={CARD_WIDTH}
                  height={CARD_HEIGHT}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-1.5 pb-1.5 pt-5">
                  <span
                    className="block text-[10px] font-black uppercase leading-tight tracking-wide text-white"
                    style={{ textShadow: '0 1px 3px rgba(0,0,0,0.95)' }}
                  >
                    {card.label}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
