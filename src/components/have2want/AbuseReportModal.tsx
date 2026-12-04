// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// Modale segnalazione abusi: 5 motivi + policy auto-ban
// Usa submitAbuseReportToCloud da firestoreService

import React, { useState } from 'react';
import { X, AlertTriangle, Shield, CheckCircle2, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { submitAbuseReportToCloud } from '@/lib/firestoreService';
import { AbuseReportReason, AbuseReportPayload } from '@/types';

interface AbuseReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetId: string;
  targetType: 'listing' | 'shop' | 'user';
  listingId?: string;
}

const REASONS: { value: AbuseReportReason; label: string; description: string; icon: React.ComponentType<{ className?: string }> }[] = [
  {
    value: 'spam',
    label: 'Spam / Contenuto promozionale non autorizzato',
    description: 'Annunci ripetuti, link esterni non pertinenti, autopromozione eccessiva',
    icon: AlertTriangle,
  },
  {
    value: 'fake_listing',
    label: 'Annuncio falso / Ingannevole',
    description: 'Foto non corrispondenti, prezzo irrealistico, descrizione mendace',
    icon: Shield,
  },
  {
    value: 'offensive',
    label: 'Contenuto offensivo / Inappropriato',
    description: 'Linguaggio d\'odio, minacce, contenuti per adulti non consentiti',
    icon: AlertTriangle,
  },
  {
    value: 'scam',
    label: 'Tentativo di truffa / Frode',
    description: 'Richieste pagamento fuori piattaforma, phishing, schemi piramidali',
    icon: Shield,
  },
  {
    value: 'other',
    label: 'Altro motivo',
    description: 'Violazione termini servizio, privacy, o altra policy non elencata',
    icon: AlertTriangle,
  },
];

export function AbuseReportModal({
  isOpen,
  onClose,
  targetId,
  targetType,
  listingId,
}: AbuseReportModalProps) {
  const [selectedReason, setSelectedReason] = useState<AbuseReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async () => {
    if (!selectedReason) {
      toast.error('Seleziona un motivo per la segnalazione');
      return;
    }
    if (details.trim().length < 10) {
      toast.error('Aggiungi almeno 10 caratteri di dettaglio');
      return;
    }

    setSubmitting(true);
    try {
      const payload: AbuseReportPayload = {
        id: `abuse-${Date.now()}`,
        reporterUsername: 'utente',
        targetUsername: '',
        targetId,
        listingId,
        targetType,
        reason: selectedReason,
        reasonLabel: REASONS.find(r => r.value === selectedReason)?.label || selectedReason,
        details: details.trim(),
        timestamp: new Date().toISOString(),
        status: 'inviata',
      };

      const success = await submitAbuseReportToCloud(payload);
      
      if (success) {
        setSubmitted(true);
        toast.success('Segnalazione inviata. Il team moderazione la esaminerà.');
      } else {
        toast.error('Errore invio segnalazione. Riprova.');
      }
    } catch (err) {
      console.error('[AbuseReport] Errore:', err);
      toast.error('Errore di rete. Riprova.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="abuse-report-title"
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="w-full max-w-md bg-gray-900 border border-gray-700 rounded-2xl overflow-hidden shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-700 bg-gray-950/50">
            <h2 id="abuse-report-title" className="text-lg font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-400" />
              Segnala Abuso
            </h2>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-gray-800 text-gray-400 hover:text-white transition-colors"
              aria-label="Chiudi"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
            {!submitted ? (
              <>
                <div className="bg-gray-800/50 rounded-xl p-3 border border-gray-700">
                  <p className="text-sm text-gray-300 mb-2">
                    Stai segnalando: <span className="font-medium text-white capitalize">{targetType}</span>
                    {listingId && <span className="text-gray-500 ml-2">(Annuncio: {listingId.slice(0, 12)}...)</span>}
                  </p>
                  <p className="text-xs text-gray-500">
                    Le segnalazioni sono anonime. Il team moderazione valuterà entro 24h.
                    Policy auto-ban: 3 segnalazioni confermate = ban commerciale 99 anni.
                  </p>
                </div>

                <fieldset className="space-y-3">
                  <legend className="text-sm font-semibold text-gray-200 mb-2 block">Motivo segnalazione</legend>
                  <div className="grid gap-2" role="radiogroup" aria-label="Scegli il motivo">
                    {REASONS.map((reason) => (
                      <label
                        key={reason.value}
                        className={`relative flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                          selectedReason === reason.value
                            ? 'border-red-500 bg-red-500/10 ring-2 ring-red-500/20'
                            : 'border-gray-700 hover:border-gray-600 bg-gray-800/50'
                        }`}
                        role="radio"
                        aria-checked={selectedReason === reason.value}
                      >
                        <input
                          type="radio"
                          name="abuse-reason"
                          value={reason.value}
                          checked={selectedReason === reason.value}
                          onChange={() => setSelectedReason(reason.value)}
                          className="sr-only"
                        />
                        {(() => {
                          const Icon = reason.icon as unknown as React.ComponentType<any>;
                          return (
                            <Icon className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: selectedReason === reason.value ? '#ef4444' : '#9ca3af' }} />
                          );
                        })()}
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-white">{reason.label}</div>
                          <div className="text-xs text-gray-400 mt-0.5">{reason.description}</div>
                        </div>
                        {selectedReason === reason.value && (
                          <CheckCircle2 className="w-5 h-5 text-red-400 flex-shrink-0" />
                        )}
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div>
                  <label htmlFor="abuse-details" className="block text-sm font-medium text-gray-200 mb-2">
                    Dettagli aggiuntivi (minimo 10 caratteri)
                  </label>
                  <textarea
                    id="abuse-details"
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    rows={4}
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl p-3 text-white placeholder-gray-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none resize-none"
                    placeholder="Descrivi cosa hai osservato... (es. link sospetti, foto rubate, richieste pagamento esterno)"
                    aria-describedby="details-hint"
                  />
                  <p id="details-hint" className="text-xs text-gray-500 mt-1 text-right">
                    {details.length}/500 caratteri
                  </p>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    onClick={onClose}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 font-medium hover:bg-gray-700 hover:text-white transition-colors"
                  >
                    Annulla
                  </button>
                  <button
                    onClick={handleSubmit}
                    disabled={submitting || !selectedReason}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 text-white font-medium hover:bg-red-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Invio...
                      </>
                    ) : (
                      'Invia Segnalazione'
                    )}
                  </button>
                </div>
              </>
            ) : (
              <div className="text-center py-8">
                <div className="w-16 h-16 mx-auto mb-4 bg-green-500/20 rounded-full flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8 text-green-400" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Segnalazione inviata</h3>
                <p className="text-gray-400 mb-6">
                  Grazie per aver contribuito a mantenere la community sicura.
                  Il team moderazione esaminerà la tua segnalazione entro 24 ore.
                </p>
                <button
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-xl bg-[#00ff66] text-black font-bold hover:bg-[#00e65e] transition-colors"
                >
                  Chiudi
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

export default AbuseReportModal;