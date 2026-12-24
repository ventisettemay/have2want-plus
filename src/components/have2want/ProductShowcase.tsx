import React from 'react';
import { Cpu, Wrench, Bike, Car, Shirt, Home, Wheat, Globe2 } from 'lucide-react';
import { GlobalProduct } from '@/lib/globalProductsCatalog';

const CATEGORY_VISUALS: Record<
  GlobalProduct['category'],
  { from: string; to: string; Glyph: typeof Cpu }
> = {
  tecnologia: { from: '#0ea5e9', to: '#4338ca', Glyph: Cpu },
  bricolage: { from: '#f59e0b', to: '#b45309', Glyph: Wrench },
  mobilita: { from: '#10b981', to: '#0f766e', Glyph: Bike },
  motori: { from: '#f43f5e', to: '#9f1239', Glyph: Car },
  moda: { from: '#d946ef', to: '#7e22ce', Glyph: Shirt },
  casa: { from: '#84cc16', to: '#15803d', Glyph: Home },
  artigianato: { from: '#eab308', to: '#a16207', Glyph: Wheat },
};

const COUNTRY_LABELS: Record<string, string> = { IT: 'Italia', GLOBAL: 'Mondo' };

export default function ProductShowcase({ product }: { product: GlobalProduct }) {
  const visual = CATEGORY_VISUALS[product.category];
  const Glyph = visual.Glyph;

  return (
    <div
      className="relative h-full w-full"
      style={{ backgroundImage: `linear-gradient(135deg, ${visual.from}, ${visual.to})` }}
    >
      <div
        className="absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'linear-gradient(rgba(0,0,0,0.45) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.45) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      />
      <div className="relative z-10 h-full w-full p-3 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <span className="px-2 py-0.5 rounded-lg bg-black/45 text-[10px] font-black text-white flex items-center gap-1">
            <Globe2 className="w-3 h-3" />
            {COUNTRY_LABELS[product.countryCode] || product.countryCode}
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-black/45 text-[10px] font-bold text-white/90 text-right">
            {product.categoryLabel}
          </span>
        </div>
        <Glyph className="w-11 h-11 text-white/90" strokeWidth={1.5} />
        <div className="font-mono text-[10px] text-white/85 flex flex-wrap gap-x-2">
          <span>SKU {product.sku}</span>
          <span>EAN {product.ean}</span>
        </div>
      </div>
    </div>
  );
}
