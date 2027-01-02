import React from 'react';

export interface CategoryPhotoItem {
  id: string;
  label: string;
  subtitle?: string;
  image?: string;
  badge?: string;
  /** Testo grande al posto della foto: numero di emergenza, importo, sigla. */
  value?: string;
  /** Colore del riquadro quando non c'è una foto da mostrare. */
  accent?: string;
}

interface CategoryPhotoCardProps {
  item: CategoryPhotoItem;
  active?: boolean;
  onSelect: (id: string) => void;
  large?: boolean;
}

/** Scheda categoria: foto piena, velo scuro in basso, nome e riga breve sopra la foto. */
export function CategoryPhotoCard({ item, active = false, onSelect, large = false }: CategoryPhotoCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(item.id)}
      data-category-card={item.id}
      aria-pressed={active}
      title={item.subtitle ? `${item.label} — ${item.subtitle}` : item.label}
      className={`group relative w-full overflow-hidden rounded-2xl text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00ff66] ${
        active ? 'ring-2 ring-[#00ff66]' : ''
      }`}
    >
      {item.image ? (
        <img
          src={item.image}
          alt={item.label}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <span
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background: `linear-gradient(135deg, ${item.accent || '#ef4444'}33 0%, #0a0a0a 62%)`,
          }}
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/55 to-black/10"
      />
      {!item.image && item.value && (
        <span
          aria-hidden="true"
          className="absolute right-3 top-2 z-10 text-[26px] font-black leading-none"
          style={{ color: item.accent || '#fca5a5' }}
        >
          {item.value}
        </span>
      )}
      <span
        className={`relative z-10 flex flex-col justify-end gap-0.5 p-3 ${
          large ? 'min-h-[168px]' : 'min-h-[132px]'
        }`}
      >
        {item.badge && (
          <span className="text-[9px] font-black uppercase tracking-wider text-[#00ff66]">{item.badge}</span>
        )}
        <span className="text-[13px] font-black leading-tight text-white drop-shadow">{item.label}</span>
        {item.subtitle && (
          <span className="text-[10.5px] font-semibold leading-snug text-zinc-300 line-clamp-2">
            {item.subtitle}
          </span>
        )}
      </span>
    </button>
  );
}

interface CategoryPhotoGridProps {
  items: CategoryPhotoItem[];
  onSelect: (id: string) => void;
  activeId?: string | null;
  columns?: 1 | 2;
  large?: boolean;
  className?: string;
  ariaLabel?: string;
}

export default function CategoryPhotoGrid({
  items,
  onSelect,
  activeId = null,
  columns = 2,
  large = false,
  className = '',
  ariaLabel = 'Categorie',
}: CategoryPhotoGridProps) {
  if (items.length === 0) return null;

  return (
    <div
      data-category-grid="true"
      aria-label={ariaLabel}
      className={`grid ${columns === 2 ? 'grid-cols-2' : 'grid-cols-1'} gap-2.5 ${className}`}
    >
      {items.map((item) => (
        <CategoryPhotoCard
          key={item.id}
          item={item}
          active={activeId === item.id}
          onSelect={onSelect}
          large={large}
        />
      ))}
    </div>
  );
}
