import React, { useMemo, useState } from 'react';
import { publishTrackTrickReportToCloud } from '@/lib/firestoreService';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BadgeCheck,
  Ban,
  Bell,
  BellRing,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Clock,
  Download,
  Eye,
  FileText,
  Flag,
  Globe2,
  Info,
  Lock,
  Receipt,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  X,
} from 'lucide-react';

type TrackTrickTab = 'TRACK' | 'TRICK' | 'TRUECOST' | 'WATCH' | 'ACT' | 'CERTIFIED';
type ReportStatus = 'segnalato' | 'in_verifica' | 'verificato' | 'archiviato';

interface CostBreakdown {
  base: number;
  fees: number;
  taxes: number;
  extras: number;
  renewal: number;
  penalty: number;
}

interface TrackTrickEntity {
  id: string;
  name: string;
  category: string;
  location: string;
  trustScore: number;
  verified: boolean;
  coccarda: boolean;
  declaredPrice: number;
  trueCost: number;
  reports: number;
  verifiedReviews: number;
  integrityScore: number;
  breakdown: CostBreakdown;
  sponsor?: string;
}

interface TrickReport {
  id: string;
  entityId: string;
  title: string;
  category: string;
  status: ReportStatus;
  date: string;
  evidence: number;
  summary: string;
}

interface WatchAlert {
  id: string;
  entityId: string;
  label: string;
  detail: string;
  active: boolean;
}

const ENTITIES: TrackTrickEntity[] = [
  {
    id: 'voltrend',
    name: 'VoltRent',
    category: 'Noleggio auto elettriche',
    location: 'Barcellona, ES',
    trustScore: 92,
    verified: true,
    coccarda: true,
    declaredPrice: 39,
    trueCost: 61.5,
    reports: 1,
    verifiedReviews: 184,
    integrityScore: 96,
    breakdown: { base: 39, fees: 9.5, taxes: 7.8, extras: 3.2, renewal: 0, penalty: 2 },
  },
  {
    id: 'northline',
    name: 'NorthLine Services',
    category: 'Assistenza casa',
    location: 'Berlino, DE',
    trustScore: 78,
    verified: false,
    coccarda: false,
    declaredPrice: 89,
    trueCost: 124.4,
    reports: 3,
    verifiedReviews: 41,
    integrityScore: 71,
    breakdown: { base: 89, fees: 12, taxes: 16.4, extras: 7, renewal: 0, penalty: 0 },
    sponsor: 'Sponsor dichiarato',
  },
  {
    id: 'cloudbox',
    name: 'CloudBox',
    category: 'Cloud storage',
    location: 'Austin, US',
    trustScore: 88,
    verified: true,
    coccarda: false,
    declaredPrice: 12,
    trueCost: 21.9,
    reports: 0,
    verifiedReviews: 1204,
    integrityScore: 93,
    breakdown: { base: 12, fees: 1.9, taxes: 2.2, extras: 0, renewal: 5.8, penalty: 0 },
  },
  {
    id: 'solaris',
    name: 'Solaris Mobile',
    category: 'Telefonia',
    location: 'Singapore, SG',
    trustScore: 64,
    verified: false,
    coccarda: false,
    declaredPrice: 19,
    trueCost: 38.7,
    reports: 5,
    verifiedReviews: 18,
    integrityScore: 52,
    breakdown: { base: 19, fees: 4.5, taxes: 3.2, extras: 8, renewal: 0, penalty: 4 },
  },
  {
    id: 'greenroute',
    name: 'GreenRoute',
    category: 'Logistica e consegne',
    location: 'Lisbona, PT',
    trustScore: 90,
    verified: true,
    coccarda: true,
    declaredPrice: 24,
    trueCost: 27.6,
    reports: 0,
    verifiedReviews: 356,
    integrityScore: 98,
    breakdown: { base: 24, fees: 1.8, taxes: 1.8, extras: 0, renewal: 0, penalty: 0 },
  },
];

const INITIAL_REPORTS: TrickReport[] = [
  {
    id: 'r1',
    entityId: 'northline',
    title: 'Costo di chiamata non dichiarato',
    category: 'Costi nascosti',
    status: 'in_verifica',
    date: '2026-12-09',
    evidence: 2,
    summary: 'Il preventivo iniziale non includeva la quota di trasferta. La ricevuta mostra 35 € in più.',
  },
  {
    id: 'r2',
    entityId: 'solaris',
    title: 'Rinnovo automatico non segnalato',
    category: 'Clausole contrattuali',
    status: 'verificato',
    date: '2026-12-04',
    evidence: 3,
    summary: 'Il contratto prevede il rinnovo automatico con preavviso di 7 giorni, non indicato nella pagina di acquisto.',
  },
  {
    id: 'r3',
    entityId: 'voltrend',
    title: 'Deposito cauzionale restituito in ritardo',
    category: 'Rimborsi',
    status: 'archiviato',
    date: '2026-11-28',
    evidence: 1,
    summary: 'Il deposito è stato restituito dopo 21 giorni. Il fornitore ha fornito prova del ritardo bancario.',
  },
  {
    id: 'r4',
    entityId: 'northline',
    title: 'Prezzo diverso tra app e ricevuta',
    category: 'Prezzo',
    status: 'segnalato',
    date: '2026-12-11',
    evidence: 1,
    summary: 'Il prezzo mostrato nell’app era 89 €, la ricevuta riporta 124,40 €.',
  },
];

const INITIAL_ALERTS: WatchAlert[] = [
  {
    id: 'a1',
    entityId: 'voltrend',
    label: 'Variazione prezzo',
    detail: 'Il prezzo base è cambiato 2 volte negli ultimi 30 giorni.',
    active: true,
  },
  {
    id: 'a2',
    entityId: 'northline',
    label: 'Nuova segnalazione',
    detail: 'Una nuova segnalazione è stata aperta il 11/12/2026.',
    active: true,
  },
  {
    id: 'a3',
    entityId: 'solaris',
    label: 'Rinnovo in arrivo',
    detail: 'Il rinnovo automatico scatta tra 7 giorni.',
    active: false,
  },
];

const TAB_CONFIG: Array<{ id: TrackTrickTab; label: string; icon: React.ElementType }> = [
  { id: 'TRACK', label: 'Track', icon: Search },
  { id: 'TRICK', label: 'Trick', icon: Flag },
  { id: 'TRUECOST', label: 'TrueCost', icon: CircleDollarSign },
  { id: 'WATCH', label: 'Watch', icon: Bell },
  { id: 'ACT', label: 'Act', icon: Scale },
  { id: 'CERTIFIED', label: 'Certified', icon: BadgeCheck },
];

const STATUS_STYLE: Record<ReportStatus, string> = {
  segnalato: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  in_verifica: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  verificato: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  archiviato: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/40',
};

const STATUS_LABEL: Record<ReportStatus, string> = {
  segnalato: 'Segnalato',
  in_verifica: 'In verifica',
  verificato: 'Verificato',
  archiviato: 'Archiviato',
};

const formatPrice = (value: number) =>
  new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(value);

const costRows = (breakdown: CostBreakdown) => [
  { label: 'Prezzo base dichiarato', value: breakdown.base, tone: 'neutral' },
  { label: 'Commissioni e fee', value: breakdown.fees, tone: 'warning' },
  { label: 'Tasse e contributi', value: breakdown.taxes, tone: 'neutral' },
  { label: 'Extra e servizi aggiuntivi', value: breakdown.extras, tone: 'warning' },
  { label: 'Rinnovo automatico', value: breakdown.renewal, tone: 'warning' },
  { label: 'Penali e clausole', value: breakdown.penalty, tone: 'danger' },
];

function TrustBadge({ entity }: { entity: TrackTrickEntity }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black ${
          entity.trustScore >= 85
            ? 'border-teal-400/40 bg-teal-400/10 text-teal-300'
            : entity.trustScore >= 70
              ? 'border-amber-400/40 bg-amber-400/10 text-amber-300'
              : 'border-rose-400/40 bg-rose-400/10 text-rose-300'
        }`}
      >
        <ShieldCheck className="h-3 w-3" />
        Trust {entity.trustScore}
      </span>
      {entity.verified && (
        <span className="inline-flex items-center gap-1 rounded-full border border-teal-300/40 bg-teal-300/10 px-2 py-0.5 text-[10px] font-black text-teal-200">
          <BadgeCheck className="h-3 w-3" />
          V Verified
        </span>
      )}
      {entity.coccarda && (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-300/10 px-2 py-0.5 text-[10px] font-black text-amber-200">
          <Award className="h-3 w-3" />
          Coccarda
        </span>
      )}
    </div>
  );
}

function EntityCard({
  entity,
  active,
  onSelect,
}: {
  entity: TrackTrickEntity;
  active: boolean;
  onSelect: () => void;
}) {
  const delta = entity.trueCost - entity.declaredPrice;
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full rounded-2xl border p-4 text-left transition-all ${
        active
          ? 'border-teal-400/70 bg-teal-400/10 shadow-[0_0_30px_rgba(45,212,191,0.12)]'
          : 'border-zinc-800 bg-zinc-950/80 hover:border-teal-500/40 hover:bg-zinc-900'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-black text-white">{entity.name}</span>
            {entity.sponsor && (
              <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-zinc-400">
                Sponsor
              </span>
            )}
          </div>
          <div className="mt-0.5 text-[11px] text-zinc-400">
            {entity.category} · {entity.location}
          </div>
        </div>
        <ChevronRight className={`h-4 w-4 shrink-0 ${active ? 'text-teal-300' : 'text-zinc-600'}`} />
      </div>

      <div className="mt-3">
        <TrustBadge entity={entity} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
        <div className="rounded-xl border border-zinc-800 bg-black/40 px-2.5 py-2">
          <div className="text-zinc-500">Dichiarato</div>
          <div className="font-black text-zinc-200">{formatPrice(entity.declaredPrice)}</div>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-black/40 px-2.5 py-2">
          <div className="text-zinc-500">TrueCost</div>
          <div className="font-black text-teal-300">{formatPrice(entity.trueCost)}</div>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between text-[10px]">
        <span className="text-zinc-500">{entity.reports} segnalazioni</span>
        <span className={delta > 0 ? 'font-black text-amber-300' : 'font-black text-teal-300'}>
          {delta > 0 ? '+' : ''}
          {formatPrice(delta)} nascosti
        </span>
      </div>
    </button>
  );
}

export function TrackTrickPage({
  currentUser,
  selectedCountry,
}: {
  currentUser?: { id?: string; username?: string } | null;
  selectedCountry?: { name?: string; code?: string } | null;
}) {
  const [tab, setTab] = useState<TrackTrickTab>('TRACK');
  const [query, setQuery] = useState('');
  const [activeEntityId, setActiveEntityId] = useState(ENTITIES[0].id);
  const [reports, setReports] = useState<TrickReport[]>(INITIAL_REPORTS);
  const [alerts, setAlerts] = useState<WatchAlert[]>(INITIAL_ALERTS);
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportTitle, setReportTitle] = useState('');
  const [reportCategory, setReportCategory] = useState('Costi nascosti');
  const [reportSummary, setReportSummary] = useState('');
  const [reportEvidence, setReportEvidence] = useState('1');
  const [aiResult, setAiResult] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);

  const handleAiAnalyze = async () => {
    const target = query.trim();
    if (!target) return;
    setIsAiLoading(true);
    setAiResult('');
    try {
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `Analizza "${target}" in 4 righe: TrueCost (costi nascosti), Trick (anomalie), Watch (alert), Act (azione).`,
          system: 'Sei TrackTrick. Rispondi in italiano, massimo 4 righe, tono neutro, nessuna accusa senza prove.',
          targetSection: 'TRACKTRICK',
          temperature: 0.3,
        }),
      });
      const data = await res.json().catch(() => ({}));
      setAiResult(typeof data?.text === 'string' ? data.text : '');
    } catch {
      setAiResult('');
    } finally {
      setIsAiLoading(false);
    }
  };

  const activeEntity = useMemo(
    () => ENTITIES.find((entity) => entity.id === activeEntityId) || ENTITIES[0],
    [activeEntityId]
  );

  const filteredEntities = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return ENTITIES;
    return ENTITIES.filter((entity) =>
      [entity.name, entity.category, entity.location].some((value) =>
        value.toLowerCase().includes(normalized)
      )
    );
  }, [query]);

  const activeReports = useMemo(
    () => reports.filter((report) => report.entityId === activeEntity.id),
    [activeEntity.id, reports]
  );

  const activeAlerts = useMemo(
    () => alerts.filter((alert) => alert.entityId === activeEntity.id),
    [activeEntity.id, alerts]
  );

  const hiddenCost = activeEntity.trueCost - activeEntity.declaredPrice;
  const hiddenPercent = activeEntity.declaredPrice
    ? Math.round((hiddenCost / activeEntity.declaredPrice) * 100)
    : 0;

  const handleTrack = () => {
    if (!query.trim()) {
      toast.info('Scrivi un prodotto, un servizio o un’azienda da tracciare.');
      return;
    }
    const found = filteredEntities[0];
    if (found) {
      setActiveEntityId(found.id);
      toast.success(`TrackTrick ha trovato ${found.name}.`);
    } else {
      toast.info('Nessun risultato. Prova con un nome più preciso.');
    }
  };

  const handleAddReport = () => {
    if (!reportTitle.trim() || !reportSummary.trim()) {
      toast.info('Titolo e descrizione sono obbligatori.');
      return;
    }
    const newReport: TrickReport = {
      id: `r_${Date.now()}`,
      entityId: activeEntity.id,
      title: reportTitle.trim(),
      category: reportCategory,
      status: 'segnalato',
      date: new Date().toISOString().slice(0, 10),
      evidence: Math.max(1, Number(reportEvidence) || 1),
      summary: reportSummary.trim(),
    };
    setReports((current) => [newReport, ...current]);
    publishTrackTrickReportToCloud(newReport).catch(() => {});
    setReportTitle('');
    setReportSummary('');
    setReportEvidence('1');
    setShowReportForm(false);
    toast.success('Segnalazione registrata. Stato: segnalato.');
  };

  const toggleAlert = (alertId: string) => {
    setAlerts((current) =>
      current.map((alert) => (alert.id === alertId ? { ...alert, active: !alert.active } : alert))
    );
  };

  const handleAction = (label: string) => {
    toast.success(`${label}: modello pronto.`, {
      description: 'Compila i dati, allega le prove e invia. TrackTrick non invia nulla senza la tua conferma.',
      duration: 4500,
    });
  };

  const renderTrack = () => (
    <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
      <div className="space-y-3">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-black uppercase tracking-widest text-teal-300">Track</div>
              <div className="text-[11px] text-zinc-400">
                Cerca un’entità, poi apri TrueCost e Trick.
              </div>
            </div>
            <span className="rounded-full border border-zinc-700 bg-black/50 px-2 py-0.5 text-[10px] font-bold text-zinc-400">
              {filteredEntities.length} risultati
            </span>
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-teal-300" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') handleTrack();
                }}
                placeholder="Prodotto, servizio o azienda..."
                className="w-full rounded-xl border border-zinc-700 bg-black/60 py-2.5 pl-10 pr-9 text-sm text-white placeholder-zinc-500 outline-none focus:border-teal-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                  aria-label="Cancella ricerca"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={handleTrack}
              className="rounded-xl border border-teal-400/50 bg-teal-400 px-4 py-2.5 text-xs font-black text-black transition hover:bg-teal-300"
            >
              Track
            </button>
            <button
              type="button"
              onClick={handleAiAnalyze}
              disabled={isAiLoading || !query.trim()}
              className="rounded-xl border border-zinc-700 bg-black/60 px-4 py-2.5 text-xs font-black text-teal-300 transition hover:border-teal-400 disabled:opacity-50"
            >
              {isAiLoading ? 'Analizzo...' : 'Analisi AI'}
            </button>
          </div>
          {aiResult && (
            <div className="mt-2 rounded-xl border border-teal-500/30 bg-black/50 p-2.5 text-[11px] leading-relaxed text-zinc-200 whitespace-pre-wrap">
              {aiResult}
            </div>
          )}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {filteredEntities.map((entity) => (
            <EntityCard
              key={entity.id}
              entity={entity}
              active={entity.id === activeEntity.id}
              onSelect={() => setActiveEntityId(entity.id)}
            />
          ))}
        </div>
        {filteredEntities.length === 0 && (
          <div className="rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/60 p-6 text-center">
            <Search className="mx-auto h-6 w-6 text-zinc-600" />
            <div className="mt-2 text-sm font-black text-zinc-300">Nessun risultato</div>
            <div className="text-xs text-zinc-500">Prova con il nome dell’azienda o del servizio.</div>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="rounded-2xl border border-teal-500/30 bg-gradient-to-br from-teal-500/15 via-zinc-950 to-zinc-950 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-black uppercase tracking-widest text-teal-300">
                Scheda entità
              </div>
              <div className="mt-1 text-lg font-black text-white">{activeEntity.name}</div>
              <div className="text-xs text-zinc-400">
                {activeEntity.category} · {activeEntity.location}
              </div>
            </div>
            <ShieldCheck className="h-7 w-7 text-teal-300" />
          </div>
          <div className="mt-3">
            <TrustBadge entity={activeEntity} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-zinc-800 bg-black/40 p-2.5">
              <div className="text-[10px] text-zinc-500">Prezzo dichiarato</div>
              <div className="text-sm font-black text-white">{formatPrice(activeEntity.declaredPrice)}</div>
            </div>
            <div className="rounded-xl border border-teal-500/30 bg-teal-500/10 p-2.5">
              <div className="text-[10px] text-teal-300/80">TrueCost</div>
              <div className="text-sm font-black text-teal-200">{formatPrice(activeEntity.trueCost)}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTab('TRUECOST')}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-teal-400/40 bg-teal-400/10 px-3 py-2 text-xs font-black text-teal-200 transition hover:bg-teal-400/20"
          >
            Apri TrueCost <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
          <div className="flex items-center gap-2 text-xs font-black text-zinc-200">
            <Info className="h-4 w-4 text-teal-300" />
            Contesto
          </div>
          <div className="mt-2 space-y-1 text-[11px] leading-relaxed text-zinc-400">
            <div>Paese selezionato: {selectedCountry?.name || 'Mondo / Globale'}</div>
            <div>Utente: {currentUser?.username || 'Pioneer'}</div>
            <div>TrackTrick non usa un paese predefinito: ogni entità porta il proprio territorio.</div>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3">
          <div className="flex items-center gap-2 text-[11px] font-black text-amber-200">
            <Sparkles className="h-4 w-4" />
            Sponsor dichiarato
          </div>
          <div className="mt-1 text-[11px] leading-relaxed text-amber-100/80">
            NorthLine Services paga per visibilità. Non può comprare la V, la coccarda o la rimozione
            di una segnalazione.
          </div>
        </div>
      </div>
    </div>
  );

  const renderTrick = () => (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-3">
        <div>
          <div className="text-xs font-black uppercase tracking-widest text-teal-300">Trick</div>
          <div className="text-[11px] text-zinc-400">
            Segnalazioni con prove, stato e diritto di replica.
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowReportForm((value) => !value)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-400/10 px-3 py-2 text-xs font-black text-rose-200 transition hover:bg-rose-400/20"
        >
          <Flag className="h-3.5 w-3.5" />
          Segnala un trick
        </button>
      </div>

      {showReportForm && (
        <div className="rounded-2xl border border-rose-500/30 bg-zinc-950/90 p-4">
          <div className="flex items-center justify-between">
            <div className="text-xs font-black text-white">Nuova segnalazione</div>
            <button type="button" onClick={() => setShowReportForm(false)} className="text-zinc-500 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <input
              value={reportTitle}
              onChange={(event) => setReportTitle(event.target.value)}
              placeholder="Titolo della segnalazione"
              className="rounded-xl border border-zinc-700 bg-black/60 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-rose-400"
            />
            <select
              value={reportCategory}
              onChange={(event) => setReportCategory(event.target.value)}
              className="rounded-xl border border-zinc-700 bg-black/60 px-3 py-2 text-xs text-white outline-none focus:border-rose-400"
            >
              <option>Costi nascosti</option>
              <option>Clausole contrattuali</option>
              <option>Prezzo</option>
              <option>Rimborsi</option>
              <option>Pubblicità ingannevole</option>
              <option>Servizio non erogato</option>
            </select>
            <input
              value={reportEvidence}
              onChange={(event) => setReportEvidence(event.target.value)}
              type="number"
              min={1}
              max={10}
              placeholder="Numero prove"
              className="rounded-xl border border-zinc-700 bg-black/60 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-rose-400"
            />
            <div className="text-[10px] text-zinc-500 sm:col-span-2">
              Le prove sono obbligatorie per la verifica. Nessuna accusa senza documento.
            </div>
            <textarea
              value={reportSummary}
              onChange={(event) => setReportSummary(event.target.value)}
              placeholder="Cosa è successo? Inserisci date, importi e riferimenti."
              rows={3}
              className="rounded-xl border border-zinc-700 bg-black/60 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-rose-400 sm:col-span-2"
            />
          </div>
          <button
            type="button"
            onClick={handleAddReport}
            className="mt-3 w-full rounded-xl border border-rose-400/50 bg-rose-400 px-3 py-2 text-xs font-black text-black transition hover:bg-rose-300"
          >
            Registra segnalazione
          </button>
        </div>
      )}

      <div className="grid gap-2">
        {activeReports.map((report) => (
          <div key={report.id} className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-black text-white">{report.title}</div>
                <div className="mt-0.5 text-[11px] text-zinc-500">
                  {report.category} · {report.date} · {report.evidence} prove
                </div>
              </div>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-black ${STATUS_STYLE[report.status]}`}>
                {STATUS_LABEL[report.status]}
              </span>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-zinc-300">{report.summary}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[10px] text-zinc-500">
              <span className="inline-flex items-center gap-1">
                <FileText className="h-3 w-3" /> Prove allegate
              </span>
              <span className="inline-flex items-center gap-1">
                <Scale className="h-3 w-3" /> Diritto di replica attivo
              </span>
            </div>
          </div>
        ))}
        {activeReports.length === 0 && (
          <div className="rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/60 p-6 text-center">
            <CheckCircle2 className="mx-auto h-6 w-6 text-teal-300" />
            <div className="mt-2 text-sm font-black text-zinc-200">Nessuna segnalazione aperta</div>
            <div className="text-xs text-zinc-500">
              {activeEntity.name} non ha segnalazioni attive nel TrackTrick Hub.
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const renderTrueCost = () => (
    <div className="grid gap-4 lg:grid-cols-[1fr_0.8fr]">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-black uppercase tracking-widest text-teal-300">TrueCost</div>
            <div className="text-lg font-black text-white">{activeEntity.name}</div>
            <div className="text-[11px] text-zinc-400">
              {activeEntity.category} · {activeEntity.location}
            </div>
          </div>
          <Receipt className="h-6 w-6 text-teal-300" />
        </div>

        <div className="mt-4 space-y-1.5">
          {costRows(activeEntity.breakdown).map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between rounded-xl border border-zinc-800 bg-black/40 px-3 py-2 text-xs"
            >
              <span className="text-zinc-400">{row.label}</span>
              <span
                className={
                  row.tone === 'danger'
                    ? 'font-black text-rose-300'
                    : row.tone === 'warning'
                      ? 'font-black text-amber-300'
                      : 'font-black text-zinc-200'
                }
              >
                {formatPrice(row.value)}
              </span>
            </div>
          ))}
          <div className="mt-2 flex items-center justify-between rounded-xl border border-teal-400/40 bg-teal-400/10 px-3 py-3">
            <span className="text-xs font-black uppercase tracking-wide text-teal-200">TrueCost totale</span>
            <span className="text-lg font-black text-teal-200">{formatPrice(activeEntity.trueCost)}</span>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
          <div className="flex items-center gap-2 text-xs font-black text-amber-200">
            <TrendingDown className="h-4 w-4" />
            Differenza dal prezzo dichiarato
          </div>
          <div className="mt-2 text-3xl font-black text-amber-200">
            +{formatPrice(hiddenCost)}
          </div>
          <div className="text-[11px] text-amber-100/80">
            {hiddenPercent}% in più rispetto al prezzo mostrato. Voci: fee, extra, rinnovo, penali.
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
          <div className="flex items-center gap-2 text-xs font-black text-zinc-200">
            <Eye className="h-4 w-4 text-teal-300" />
            Cosa guardare
          </div>
          <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-zinc-400">
            <li>• Fee di attivazione o gestione.</li>
            <li>• Rinnovo automatico e preavviso.</li>
            <li>• Penali di recesso o cancellazione.</li>
            <li>• Extra non inclusi nel prezzo base.</li>
            <li>• Tasse e contributi obbligatori.</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3">
          <div className="flex items-center gap-2 text-[11px] font-black text-rose-200">
            <Ban className="h-4 w-4" />
            Nessun pay-to-remove
          </div>
          <div className="mt-1 text-[11px] leading-relaxed text-rose-100/80">
            Il fornitore non può pagare per far sparire un costo o una segnalazione verificata.
          </div>
        </div>
      </div>
    </div>
  );

  const renderWatch = () => (
    <div className="grid gap-4 lg:grid-cols-[1fr_0.8fr]">
      <div className="space-y-2">
        {activeAlerts.map((alert) => (
          <div
            key={alert.id}
            className="flex items-start justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-3"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-black text-white">
                {alert.active ? (
                  <BellRing className="h-4 w-4 text-teal-300" />
                ) : (
                  <Bell className="h-4 w-4 text-zinc-500" />
                )}
                {alert.label}
              </div>
              <div className="mt-1 text-[11px] text-zinc-400">{alert.detail}</div>
            </div>
            <button
              type="button"
              onClick={() => toggleAlert(alert.id)}
              className={`relative h-6 w-11 shrink-0 rounded-full border transition ${
                alert.active ? 'border-teal-400/60 bg-teal-400/30' : 'border-zinc-700 bg-zinc-900'
              }`}
              aria-label={alert.active ? 'Disattiva alert' : 'Attiva alert'}
            >
              <span
                className="absolute rounded-full bg-white transition-all"
                style={{ height: 18, width: 18, top: 2, left: alert.active ? 22 : 2 }}
              />
            </button>
          </div>
        ))}
        {activeAlerts.length === 0 && (
          <div className="rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/60 p-6 text-center">
            <Bell className="mx-auto h-6 w-6 text-zinc-600" />
            <div className="mt-2 text-sm font-black text-zinc-200">Nessun alert attivo</div>
            <div className="text-xs text-zinc-500">Attiva un alert per monitorare prezzi e segnalazioni.</div>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="rounded-2xl border border-teal-500/30 bg-teal-500/10 p-4">
          <div className="flex items-center gap-2 text-xs font-black text-teal-200">
            <BellRing className="h-4 w-4" />
            Watch
          </div>
          <div className="mt-2 text-[11px] leading-relaxed text-teal-100/80">
            Gli alert sono locali e non condivisi. TrackTrick ti avvisa su variazioni di prezzo, nuove
            segnalazioni e rinnovi. Nessuna notifica senza il tuo consenso.
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
          <div className="flex items-center gap-2 text-xs font-black text-zinc-200">
            <Lock className="h-4 w-4 text-teal-300" />
            Privacy
          </div>
          <div className="mt-1 text-[11px] leading-relaxed text-zinc-400">
            Il tuo paese non è un default. TrackTrick usa solo l’entità che stai guardando e non
            forza l’Italia.
          </div>
        </div>
      </div>
    </div>
  );

  const renderAct = () => {
    const actions = [
      {
        icon: FileText,
        title: 'Reclamo formale',
        detail: 'Modello con fatti, date, importi e richiesta.',
      },
      {
        icon: Receipt,
        title: 'Richiesta rimborso',
        detail: 'Lettera al fornitore con prove e termine.',
      },
      {
        icon: ShieldAlert,
        title: 'Chargeback',
        detail: 'Prepara la contestazione per il circuito di pagamento.',
      },
      {
        icon: Globe2,
        title: 'Segnala all’autorità',
        detail: 'Trova l’ente locale e scarica il modulo.',
      },
    ];
    return (
      <div className="space-y-3">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
          <div className="text-xs font-black uppercase tracking-widest text-teal-300">Act</div>
          <div className="text-[11px] text-zinc-400">
            Dopo la prova, l’azione. TrackTrick prepara il modello; sei tu a decidere se inviarlo.
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.title}
                type="button"
                onClick={() => handleAction(action.title)}
                className="group rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4 text-left transition hover:border-teal-400/50 hover:bg-zinc-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="rounded-xl border border-teal-400/30 bg-teal-400/10 p-2">
                    <Icon className="h-4 w-4 text-teal-300" />
                  </div>
                  <Download className="h-4 w-4 text-zinc-600 transition group-hover:text-teal-300" />
                </div>
                <div className="mt-3 text-sm font-black text-white">{action.title}</div>
                <div className="mt-1 text-[11px] leading-relaxed text-zinc-400">{action.detail}</div>
              </button>
            );
          })}
        </div>
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3">
          <div className="flex items-center gap-2 text-[11px] font-black text-amber-200">
            <AlertTriangle className="h-4 w-4" />
            Regola
          </div>
          <div className="mt-1 text-[11px] leading-relaxed text-amber-100/80">
            Nessuna accusa senza prova. TrackTrick mostra i fatti; non sostituisce un avvocato.
          </div>
        </div>
      </div>
    );
  };

  const renderCertified = () => (
    <div className="space-y-3">
      <div className="rounded-2xl border border-teal-500/30 bg-gradient-to-br from-teal-500/15 via-zinc-950 to-zinc-950 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-black uppercase tracking-widest text-teal-300">Certified</div>
            <div className="text-lg font-black text-white">V Verified + Coccarda</div>
            <div className="text-[11px] text-zinc-400">
              Identità, prezzi trasparenti, recensioni verificate e diritto di replica.
            </div>
          </div>
          <BadgeCheck className="h-7 w-7 text-teal-300" />
        </div>
      </div>

      <div className="grid gap-2">
        {ENTITIES.filter((entity) => entity.verified).map((entity) => (
          <div key={entity.id} className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 text-sm font-black text-white">
                  {entity.name}
                  <BadgeCheck className="h-4 w-4 text-teal-300" />
                </div>
                <div className="text-[11px] text-zinc-500">
                  {entity.category} · {entity.location}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <TrustBadge entity={entity} />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
              <div className="rounded-xl border border-zinc-800 bg-black/40 px-2.5 py-2">
                <div className="text-zinc-500">Recensioni verificate</div>
                <div className="font-black text-zinc-200">{entity.verifiedReviews}</div>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-black/40 px-2.5 py-2">
                <div className="text-zinc-500">Integrity score</div>
                <div className="font-black text-teal-300">{entity.integrityScore}/100</div>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-black/40 px-2.5 py-2">
                <div className="text-zinc-500">TrueCost</div>
                <div className="font-black text-teal-300">{formatPrice(entity.trueCost)}</div>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-black/40 px-2.5 py-2">
                <div className="text-zinc-500">Segnalazioni</div>
                <div className="font-black text-zinc-200">{entity.reports}</div>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-zinc-500">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3 text-teal-300" /> Recensioni non pagate
              </span>
              <span className="inline-flex items-center gap-1">
                <Scale className="h-3 w-3 text-teal-300" /> Diritto di replica
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3 text-teal-300" /> Audit periodico
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
        <div className="flex items-center gap-2 text-xs font-black text-zinc-200">
          <FileText className="h-4 w-4 text-teal-300" />
          Verified Charter
        </div>
        <div className="mt-2 grid gap-2 text-[11px] leading-relaxed text-zinc-400 sm:grid-cols-2">
          <div>• La V si guadagna con un audit, non si compra.</div>
          <div>• La coccarda richiede un prezzo nel miglior 25% del paniere.</div>
          <div>• Una segnalazione grave sospende la V fino alla verifica.</div>
          <div>• Nessun pagamento può alzare il rating o rimuovere una recensione.</div>
        </div>
      </div>
    </div>
  );

  const renderTab = () => {
    switch (tab) {
      case 'TRICK':
        return renderTrick();
      case 'TRUECOST':
        return renderTrueCost();
      case 'WATCH':
        return renderWatch();
      case 'ACT':
        return renderAct();
      case 'CERTIFIED':
        return renderCertified();
      default:
        return renderTrack();
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-[#050a12] text-white pt-14">
      <div className="mx-auto w-full max-w-6xl px-4 pb-20 pt-4 sm:px-6">
        <div className="overflow-hidden rounded-3xl border border-teal-500/30 bg-gradient-to-br from-[#071a24] via-[#07111b] to-[#050a12] p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-teal-400/40 bg-teal-400/10">
                <ShieldCheck className="h-6 w-6 text-teal-300" />
              </div>
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.22em] text-teal-300">
                  TrackTrick Hub
                </div>
                <h1 className="text-xl font-black leading-tight text-white sm:text-2xl">
                  Don’t trust. Verify.
                </h1>
                <p className="text-[11px] text-zinc-400 sm:text-xs">
                  Track the trick. Know the true cost. Un solo hub, sei strumenti, zero pagine duplicate.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border border-teal-400/30 bg-teal-400/10 px-2.5 py-1 text-[10px] font-black text-teal-200">
                <BadgeCheck className="h-3 w-3" /> V Verified
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-zinc-700 bg-black/40 px-2.5 py-1 text-[10px] font-black text-zinc-300">
                <Globe2 className="h-3 w-3" /> Globale
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/30 bg-rose-400/10 px-2.5 py-1 text-[10px] font-black text-rose-200">
                <Ban className="h-3 w-3" /> No pay-to-remove
              </span>
            </div>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            <div className="rounded-xl border border-zinc-800 bg-black/30 p-2.5">
              <div className="text-[10px] text-zinc-500">Entità tracciate</div>
              <div className="text-sm font-black text-white">{ENTITIES.length}</div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-black/30 p-2.5">
              <div className="text-[10px] text-zinc-500">Segnalazioni con prove</div>
              <div className="text-sm font-black text-white">{reports.length}</div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-black/30 p-2.5">
              <div className="text-[10px] text-zinc-500">Fornitori V Verified</div>
              <div className="text-sm font-black text-white">
                {ENTITIES.filter((entity) => entity.verified).length}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {TAB_CONFIG.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-black transition ${
                  active
                    ? 'border-teal-400/60 bg-teal-400 text-black'
                    : 'border-zinc-800 bg-zinc-950/80 text-zinc-300 hover:border-teal-500/40 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="mt-3">{renderTab()}</div>

        <div className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3">
          <div className="flex items-start gap-2 text-[10px] leading-relaxed text-amber-100/80">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>
              TrackTrick pubblica fatti documentati, non accuse. Ogni entità ha diritto di replica.
              Nessun pagamento può cambiare verità, badge, TrueCost o recensioni. Le prove sono
              obbligatorie per la verifica.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TrackTrickPage;
