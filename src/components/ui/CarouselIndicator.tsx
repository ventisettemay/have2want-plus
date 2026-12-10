// ============================================================================
// CarouselIndicator — pill con dot per posizione nel carosello T inverso
// ============================================================================
import React from 'react';

export interface CarouselIndicatorProps {
  total: number;
  current: number;
  onDotClick?: (index: number) => void;
  color?: string;
}

export const CarouselIndicator: React.FC<CarouselIndicatorProps> = ({
  total,
  current,
  onDotClick,
  color = 'bg-amber-500',
}) => (
  <div className="flex items-center justify-center gap-1.5 py-2">
    {Array.from({ length: total }).map((_, i) => (
      <button
        key={i}
        onClick={() => onDotClick?.(i)}
        aria-label={`Pagina ${i + 1}`}
        className={`rounded-full transition-all duration-300 ${
          i === current
            ? `${color} w-6 h-2`
            : 'bg-white/30 w-2 h-2 hover:bg-white/50'
        }`}
      />
    ))}
  </div>
);

export default CarouselIndicator;
