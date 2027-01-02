import React, { useMemo } from 'react';
import { CheckCircle2, CircleDashed, CircleAlert, CircleSlash } from 'lucide-react';
import worldBordersImg from '@/assets/images/geopolitico_world_borders_1798806038434.jpg';
import {
  READINESS_STEPS,
  attackList,
  gapDistribution,
  type ReadinessStatus,
  type ReadinessStepId,
} from '@/data/countryReadiness';
import { format, t, useLanguage } from '@/lib/i18n';

const STATUS_ICON: Record<ReadinessStatus, React.ReactNode> = {
  pronto: <CheckCircle2 className="w-4 h-4 text-[#00ff66]" />,
  parziale: <CircleAlert className="w-4 h-4 text-amber-400" />,
  assente: <CircleSlash className="w-4 h-4 text-rose-400" />,
  non_misurato: <CircleDashed className="w-4 h-4 text-zinc-500" />,
};

const VISIBLE_COUNTRIES = 24;

export default function ProgressionePage() {
  const language = useLanguage();
  const countries = useMemo(() => attackList(), []);
  const gaps = useMemo(() => gapDistribution(), []);
  const total = countries.length;
  const usable = useMemo(() => countries.filter((c) => c.readySteps >= READINESS_STEPS.length).length, [countries]);

  return (
    <div id="progressione-page" className="absolute inset-0 overflow-y-auto bg-black text-white">
      {/* Foto vera a tutta larghezza, senza cornice: il testo sta sopra, su un velo scuro. */}
      <header className="relative min-h-[300px] w-full overflow-hidden">
        <img
          src={worldBordersImg}
          alt={t('progressione.heroAlt', language)}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/65 to-black" />
        <div className="relative z-10 flex min-h-[300px] flex-col justify-end gap-3 px-5 pb-6 pt-24">
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
            {t('progressione.title', language)}
          </h1>
          <p className="max-w-xl text-sm text-zinc-300">{t('progressione.subtitle', language)}</p>
          <div className="flex items-end gap-3">
            <span className="text-5xl font-black leading-none text-[#00ff66]">{usable}</span>
            <span className="pb-1 text-sm font-bold text-zinc-400">
              {format(t('progressione.usableOf', language), { total })}
            </span>
          </div>
        </div>
      </header>

      <section id="progressione-scala" className="px-5 py-6">
        <h2 className="mb-1 text-xs font-black uppercase tracking-[0.18em] text-[#00ff66]">
          {t('progressione.ladderTitle', language)}
        </h2>
        <p className="mb-4 text-xs text-zinc-500">{t('progressione.ladderHint', language)}</p>

        <ol className="space-y-2">
          {READINESS_STEPS.map((step, position) => {
            const blocked = gaps[step.id as ReadinessStepId] || 0;
            return (
              <li
                key={step.id}
                id={`progressione-gradino-${step.id}`}
                className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-3"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/15 text-[11px] font-black text-zinc-400">
                    {position + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-sm font-bold">{t(`progressione.step.${step.id}`, language)}</h3>
                      <span className="shrink-0 text-[11px] font-bold text-zinc-500">
                        {format(t('progressione.blockedHere', language), { count: blocked })}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-400">{t(`progressione.question.${step.id}`, language)}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section id="progressione-paesi" className="px-5 pb-8">
        <h2 className="mb-1 text-xs font-black uppercase tracking-[0.18em] text-[#00ff66]">
          {t('progressione.countriesTitle', language)}
        </h2>
        <p className="mb-3 text-xs text-zinc-500">{t('progressione.countriesHint', language)}</p>

        <ul className="divide-y divide-white/5 overflow-hidden rounded-xl border border-white/10">
          {countries.slice(0, VISIBLE_COUNTRIES).map((country) => (
            <li
              key={country.code}
              id={`progressione-paese-${country.code}`}
              className="flex items-center justify-between gap-3 px-3 py-2.5"
            >
              <span className="truncate text-sm font-bold">{country.name}</span>
              <span className="flex shrink-0 items-center gap-1.5 text-[11px] font-bold text-zinc-400">
                {STATUS_ICON[country.gap.status]}
                {t(`progressione.step.${country.gap.id}`, language)}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] text-zinc-500">{t('progressione.footer', language)}</p>
      </section>
    </div>
  );
}
