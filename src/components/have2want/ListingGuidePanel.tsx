// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// ListingGuidePanel — Guida Interattiva per la creazione di annunci/contenuti
// Pulsante flottante + pannello: Principiante / Esperto, "? Come si fa?",
// controlli (Indietro/Avanti), anteprima, bozze (localStorage), conferma backend.
// Riutilizzabile da CreateListingModal, CreativeStudio, BusinessSponsorModal,
// VideoCreator. Nessuna dipendenza esterna.
// ============================================================================
import React, { useState, useEffect, useCallback } from 'react';
import {
  GraduationCap,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Save,
  CheckCircle2,
  CloudUpload,
  Eye,
  Sparkles,
  X,
} from 'lucide-react';

export type GuideMode = 'beginner' | 'expert';

export interface GuideStep {
  id: string;
  title: string;
  tip: string;
}

export const DEFAULT_GUIDE_STEPS: GuideStep[] = [
  { id: 'intent', title: 'Intento', tip: 'Scegli VENDO, SCAMBIO o CERCO. VENDO per vendere in π, SCAMBIO per barattare, CERCO per cercare.' },
  { id: 'title', title: 'Titolo', tip: 'Titolo chiaro e specifico: "iPhone 13 128GB Blu" è meglio di "iPhone".' },
  { id: 'media', title: 'Foto / Media', tip: 'Aggiungi una foto o un media reale: aumenta le probabilità di scambio.' },
  { id: 'details', title: 'Dettagli', tip: 'Compila descrizione, città e prezzo. Più dettagli = più fiducia.' },
  { id: 'preview', title: 'Anteprima', tip: 'Controlla come apparirà il contenuto prima di pubblicare.' },
  { id: 'publish', title: 'Pubblica', tip: 'Conferma la pubblicazione: il backend verificherà la registrazione.' },
];

export interface ListingGuidePanelProps {
  /** Mostra sempre il pannello aperto (es. dentro CreateListingModal). */
  alwaysOpen?: boolean;
  /** Titolo del pannello. */
  title?: string;
  /** Passi personalizzati (default: DEFAULT_GUIDE_STEPS). */
  steps?: GuideStep[];
  /** Chiave localStorage per la bozza (default: h2w_listing_draft). */
  draftKey?: string;
  /**
   * Conferma backend personalizzata. Se omessa, viene interrogato /api/health.
   * Deve risolvere true se il backend conferma, false altrimenti.
   */
  onConfirmBackend?: () => Promise<boolean>;
  /** Testo di anteprima personalizzato. */
  previewTitle?: string;
  previewSubtitle?: string;
}

const DEFAULT_DRAFT_KEY = 'h2w_listing_draft';

async function defaultConfirmBackend(): Promise<boolean> {
  try {
    const res = await fetch('/api/health', { method: 'GET' });
    return !!res && res.ok;
  } catch {
    return false;
  }
}

export const ListingGuidePanel: React.FC<ListingGuidePanelProps> = ({
  alwaysOpen = false,
  title = 'Guida Creazione',
  steps = DEFAULT_GUIDE_STEPS,
  draftKey = DEFAULT_DRAFT_KEY,
  onConfirmBackend,
  previewTitle = 'Il tuo annuncio',
  previewSubtitle = 'Cosa Hai → Cosa Cerchi',
}) => {
  const [open, setOpen] = useState(alwaysOpen);
  const [mode, setMode] = useState<GuideMode>('beginner');
  const [stepIndex, setStepIndex] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [backendState, setBackendState] = useState<'idle' | 'checking' | 'ok' | 'fail'>('idle');

  useEffect(() => {
    if (alwaysOpen) setOpen(true);
  }, [alwaysOpen]);

  // Carica bozza se presente
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.step === 'number' && parsed.step >= 0 && parsed.step < steps.length) {
          setStepIndex(parsed.step);
        }
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  const step = steps[Math.min(stepIndex, steps.length - 1)];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;

  const saveDraft = useCallback(() => {
    try {
      localStorage.setItem(draftKey, JSON.stringify({ step: stepIndex, mode, ts: Date.now() }));
      setDraftSaved(true);
      setTimeout(() => setDraftSaved(false), 2000);
    } catch {}
  }, [draftKey, stepIndex, mode]);

  const confirmBackend = useCallback(async () => {
    setBackendState('checking');
    const fn = onConfirmBackend || defaultConfirmBackend;
    try {
      const ok = await fn();
      setBackendState(ok ? 'ok' : 'fail');
      return ok;
    } catch {
      setBackendState('fail');
      return false;
    }
  }, [onConfirmBackend]);

  if (!open && !alwaysOpen) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-[60] flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-zinc-950/95 border border-amber-500/40 text-amber-300 text-[11px] font-black shadow-2xl cursor-pointer"
        title="Apri Guida Interattiva"
      >
        <GraduationCap className="w-4 h-4" /> Guida
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-[60] w-72 max-w-[calc(100vw-2rem)] bg-zinc-950/95 border border-zinc-700 rounded-2xl shadow-2xl overflow-hidden">
      <div className="flex items-center justify-between p-2.5 border-b border-zinc-800 bg-zinc-900/90">
        <div className="flex items-center gap-2 min-w-0">
          <GraduationCap className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="text-xs font-black text-white truncate">{title}</span>
          <span
            className={`px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0 ${
              mode === 'beginner'
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-violet-500/20 text-violet-300 border-violet-500/40'
            }`}
          >
            {mode === 'beginner' ? 'Principiante' : 'Esperto'}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => setMode((m) => (m === 'beginner' ? 'expert' : 'beginner'))}
            className="p-1 rounded bg-zinc-800 text-zinc-300 hover:text-white text-[10px] font-bold cursor-pointer"
            title="Cambia modalità Principiante / Esperto"
          >
            {mode === 'beginner' ? '⚡' : '🎓'}
          </button>
          {!alwaysOpen && (
            <button
              onClick={() => setOpen(false)}
              className="p-1 rounded bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
              title="Chiudi guida"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="p-2.5 space-y-2">
        <div className="flex items-center justify-between text-[10px] text-zinc-400">
          <span>
            Passo {stepIndex + 1} di {steps.length}
          </span>
          <div className="w-20 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-all"
              style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }}
            />
          </div>
        </div>

        <div className="text-xs font-bold text-white flex items-center gap-1.5">
          {step.id === 'preview' && <Eye className="w-3.5 h-3.5 text-sky-400" />}
          {step.id === 'publish' && <CloudUpload className="w-3.5 h-3.5 text-emerald-400" />}
          {step.title}
        </div>

        {mode === 'beginner' && (
          <p className="text-[11px] text-zinc-300 leading-snug">{step.tip}</p>
        )}

        {/* Anteprima */}
        {step.id === 'preview' && (
          <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800">
            <div className="text-[9px] uppercase tracking-wider text-zinc-500 mb-1 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-400" /> Anteprima
            </div>
            <div className="text-[11px] font-black text-white truncate">{previewTitle}</div>
            <div className="text-[10px] text-zinc-400 truncate">{previewSubtitle}</div>
          </div>
        )}

        {/* Conferma backend */}
        {step.id === 'publish' && (
          <div className="space-y-1.5">
            <button
              onClick={confirmBackend}
              disabled={backendState === 'checking'}
              className="w-full px-2 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              {backendState === 'checking' ? 'Verifica backend...' : 'Conferma backend'}
            </button>
            {backendState === 'ok' && (
              <div className="text-[10px] text-emerald-300 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Backend confermato
              </div>
            )}
            {backendState === 'fail' && (
              <div className="text-[10px] text-red-300">⚠ Backend non raggiungibile. Riprova.</div>
            )}
          </div>
        )}

        {showHelp && (
          <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[10px] text-emerald-200 flex items-start gap-1.5">
            <HelpCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              In modalità Principiante sei guidato passo-passo; in Esperto salti direttamente ai campi.
              Usa “Salva bozza” per riprendere più tardi e “Conferma backend” per validare la pubblicazione.
            </span>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowHelp((s) => !s)}
            className="px-2 py-1 rounded bg-zinc-800 text-zinc-300 hover:text-white text-[10px] font-bold cursor-pointer flex items-center gap-1"
          >
            <HelpCircle className="w-3 h-3" /> Come si fa?
          </button>
          <button
            onClick={saveDraft}
            className="px-2 py-1 rounded bg-zinc-800 text-zinc-300 hover:text-white text-[10px] font-bold cursor-pointer flex items-center gap-1"
            title="Salva bozza"
          >
            <Save className="w-3 h-3" /> Bozza
          </button>
          <div className="flex-1" />
          <button
            onClick={() => setStepIndex((s) => Math.max(0, s - 1))}
            disabled={isFirst}
            className="px-2 py-1 rounded bg-zinc-800 text-zinc-300 hover:text-white text-[10px] font-bold cursor-pointer disabled:opacity-40 flex items-center"
            title="Passo precedente"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          {!isLast ? (
            <button
              onClick={() => setStepIndex((s) => Math.min(steps.length - 1, s + 1))}
              className="px-3 py-1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold cursor-pointer flex items-center gap-1"
            >
              Avanti <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <span className="px-2 py-1 text-[10px] font-bold text-emerald-300">Pubblica ✓</span>
          )}
        </div>

        {draftSaved && (
          <div className="text-[10px] text-emerald-300 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Bozza salvata
          </div>
        )}
      </div>
    </div>
  );
};

export default ListingGuidePanel;