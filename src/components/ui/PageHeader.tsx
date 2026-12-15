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
  color = 'sky',
}) => {
  const c = COLOR_MAP[color] || COLOR_MAP.sky;
  return (
    <div className="relative shrink-0 px-4 pt-16 pb-3">
      <div className="max-w-5xl mx-auto flex items-center gap-2 min-w-0">
        <Icon className={`w-5 h-5 shrink-0 ${c.text}`} />
        <h1 className="text-base font-black text-gray-900 dark:text-white truncate">{title}</h1>
      </div>
    </div>
  );
};

export default PageHeader;
