// ============================================================================
// PageHeader — header condiviso per le pagine del carosello T inverso
// Sostituisce i 11 header duplicati in InvertedTPages.tsx
// ============================================================================
import React from 'react';
import { LucideIcon } from 'lucide-react';

export interface PageHeaderProps {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  color?: 'rose' | 'amber' | 'sky' | 'emerald' | 'purple' | 'indigo';
  onBack?: () => void;
  onHome?: () => void;
}

const COLOR_MAP: Record<string, { bg: string; text: string; sub: string }> = {
  rose: { bg: 'bg-rose-500/20', text: 'text-rose-600 dark:text-rose-400', sub: 'text-rose-600/80 dark:text-rose-400/80' },
  amber: { bg: 'bg-amber-500/20', text: 'text-amber-600 dark:text-amber-400', sub: 'text-amber-600/80 dark:text-amber-400/80' },
  sky: { bg: 'bg-sky-500/20', text: 'text-sky-600 dark:text-sky-400', sub: 'text-sky-600/80 dark:text-sky-400/80' },
  emerald: { bg: 'bg-emerald-500/20', text: 'text-emerald-600 dark:text-emerald-400', sub: 'text-emerald-600/80 dark:text-emerald-400/80' },
  purple: { bg: 'bg-purple-500/20', text: 'text-purple-600 dark:text-purple-400', sub: 'text-purple-600/80 dark:text-purple-400/80' },
  indigo: { bg: 'bg-indigo-500/20', text: 'text-indigo-600 dark:text-indigo-400', sub: 'text-indigo-600/80 dark:text-indigo-400/80' },
};

export const PageHeader: React.FC<PageHeaderProps> = ({
  icon: Icon,
  title,
  subtitle,
  color = 'sky',
  onBack,
  onHome,
}) => {
  const c = COLOR_MAP[color] || COLOR_MAP.sky;
  return (
    <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`p-3 rounded-2xl ${c.bg} ${c.text} shrink-0`}>
              <Icon className="w-7 h-7" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white truncate">{title}</h1>
              {subtitle && <p className={`text-sm ${c.sub} truncate`}>{subtitle}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onBack && (
              <button
                onClick={onBack}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-gray-700 dark:text-white transition-colors"
                aria-label="Indietro"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
            )}
            {onHome && (
              <button
                onClick={onHome}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-gray-700 dark:text-white transition-colors"
                aria-label="Home"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PageHeader;
