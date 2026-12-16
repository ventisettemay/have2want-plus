import React, { useEffect, useMemo, useState } from 'react';
import { Scale, Search, AlertTriangle } from 'lucide-react';
import { comparePrices } from '@/lib/priceComparator';
import { subscribeToCloudKmZeroProducts } from '@/lib/firestoreService';

interface PriceComparatorProps {
  listings?: Record<string, any>[];
  externalResults?: Record<string, any>[];
  externalMarketsAvailable?: number;
  initialQuery?: string;
  embedded?: boolean;
}

const SOURCE_LABEL: Record<string, string> = {
  P2P: 'Annuncio P2P',
  KM0: 'Vetrina Km0',
  EXTERNAL: 'Mercato esterno',
};

export default function PriceComparator({
  listings = [],
  externalResults = [],
  externalMarketsAvailable = 0,
  initialQuery = '',
  embedded = false,
}: PriceComparatorProps) {
  const [query, setQuery] = useState(initialQuery);
  const [km0Products, setKm0Products] = useState<Record<string, any>[]>([]);

  useEffect(() => {
    const unsubscribe = subscribeToCloudKmZeroProducts((products) => setKm0Products(products));
    return unsubscribe;
  }, []);

  const result = useMemo(
    () =>
      comparePrices({
        query,
        listings,
        km0Products,
        externalResults,
        externalMarketsAvailable,
      }),
    [query, listings, km0Products, externalResults, externalMarketsAvailable]
  );

  return (
    <div className={`${embedded ? '' : 'm-4'} p-3.5 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-3`}>
      <div className="flex items-center gap-1.5 text-xs font-black text-[#00ff66]">
        <Scale className="w-3.5 h-3.5" />
        <span>Comparatore prezzi</span>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Prodotto, EAN, SKU o Part Number"
          className="w-full pl-9 pr-3 py-2 rounded-xl bg-black border border-zinc-800 text-xs text-white placeholder:text-zinc-600 outline-none focus:border-[#00ff66]"
        />
      </div>

      {query.trim() && (
        <div className="space-y-2">
          {result.offers.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-[11px]">
                <thead>
                  <tr className="text-zinc-500 text-left">
                    <th className="py-1 pr-2">Fonte</th>
                    <th className="py-1 pr-2">Offerta</th>
                    <th className="py-1 pr-2">Prezzo</th>
                    <th className="py-1 pr-2">Quantità</th>
                    <th className="py-1">Prezzo unitario</th>
                  </tr>
                </thead>
                <tbody>
                  {result.offers.map((offer) => (
                    <tr
                      key={`${offer.source}-${offer.id}-${offer.title}`}
                      className={result.best && result.best.id === offer.id ? 'text-[#00ff66]' : 'text-zinc-300'}
                    >
                      <td className="py-1 pr-2">{SOURCE_LABEL[offer.source]}</td>
                      <td className="py-1 pr-2">
                        {offer.url ? (
                          <a href={offer.url} target="_blank" rel="noreferrer" className="underline">
                            {offer.title}
                          </a>
                        ) : (
                          offer.title
                        )}
                      </td>
                      <td className="py-1 pr-2">
                        {offer.price} {offer.currency}
                      </td>
                      <td className="py-1 pr-2">
                        {offer.quantity} {offer.unit || 'n.d.'}
                      </td>
                      <td className="py-1">
                        {offer.unitPrice !== null ? `${offer.unitPrice} ${offer.currency}/${offer.unit || 'unità'}` : 'n.d.'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="text-[11px] text-zinc-400 flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
            <span>{result.note}</span>
          </div>

          {result.matchedBy !== 'nessuno' && (
            <div className="text-[10px] text-zinc-500">Corrispondenza per: {result.matchedBy}</div>
          )}
        </div>
      )}
    </div>
  );
}
