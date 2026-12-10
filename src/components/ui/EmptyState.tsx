// ============================================================================
// EmptyState — stato vuoto con icona, titolo, descrizione e CTA
// ============================================================================
import React from 'react';
import { LucideIcon } from 'lucide-react';

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  color?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  color = 'text-gray-400',
}) => (
  <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
    <div className={`p-4 rounded-full bg-white/5 ${color} mb-4`}>
      <Icon className="w-10 h-10" />
    </div>
    <h3 className="text-lg font-black text-gray-900 dark:text-white mb-2">{title}</h3>
    {description && <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md mb-6">{description}</p>}
    {actionLabel && onAction && (
      <button
        onClick={onAction}
        className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-sm transition-colors shadow-lg shadow-amber-500/20"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export default EmptyState;
