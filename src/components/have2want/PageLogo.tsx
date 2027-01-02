import React from 'react';
import { HORIZONTAL_PAGES, type HorizontalPageId } from '@/lib/invertedTNavigation';

interface PageLogoBrand {
  from: string;
  to: string;
  head: string;
  tail: string;
}

// Marchi con nome proprio: la parola finale prende il gradiente del marchio.
// Nessun simbolo e nessun riquadro: resta solo il nome della pagina.
const PAGE_LOGOS: Partial<Record<HorizontalPageId, PageLogoBrand>> = {
  home: { from: '#00ff66', to: '#0ea5e9', head: 'HAVE2WANT', tail: 'PLUS' },
  defiance: { from: '#f43f5e', to: '#a855f7', head: 'Defiance', tail: 'Pulse' },
  tracktrick: { from: '#fbbf24', to: '#f97316', head: 'Track', tail: '& Trick' },
  actionflow: { from: '#a3e635', to: '#14b8a6', head: 'ActionFlow', tail: 'Hub' },
};

interface PageLogoProps {
  page: HorizontalPageId;
  compact?: boolean;
  className?: string;
}

/**
 * Nome della pagina corrente: solo testo, leggibile, senza icone.
 */
export default function PageLogo({ page, compact = false, className = '' }: PageLogoProps) {
  const def = HORIZONTAL_PAGES.find((item) => item.id === page);
  const brand = PAGE_LOGOS[page];
  const label = def?.label || 'HAVE2WANT PLUS';

  return (
    <span data-page-logo={page} className={`inline-flex items-center min-w-0 ${className}`}>
      <span
        className={`truncate font-black tracking-tight ${compact ? 'text-[13px]' : 'text-base'}`}
        style={{ color: '#ffffff' }}
      >
        {brand ? (
          <>
            {brand.head}
            <span
              className="ml-1"
              style={{
                backgroundImage: `linear-gradient(90deg, ${brand.from}, ${brand.to})`,
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                color: 'transparent',
              }}
            >
              {brand.tail}
            </span>
          </>
        ) : (
          label
        )}
      </span>
    </span>
  );
}
