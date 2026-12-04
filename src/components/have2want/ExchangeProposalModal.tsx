// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// Modale baratto dedicato: contropartita + fuzzy geocoding + Pi opzionale
// Usa fuzzyGeocode da fuzzyGeocoding.ts, HaveWantListing, ConcreteExchangeSpec da types

import React, { useState, useEffect } from 'react';
import { X, RotateCcw, ArrowRight, MapPin, Coins, Loader2, CheckCircle2, Sparkles, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { fuzzyGeocode, GeocodingResult } from '@/lib/fuzzyGeocoding';
import { HaveWantListing, ConcreteExchangeSpec } from '@/types';
import { AvatarUtenteChat } from './AvatarUtenteChat';

interface ExchangeProposalModalProps {
  isOpen: boolean;
  onClose: () => void;
  sourceListing: HaveWantListing;
  currentUser: { name: string; username: string; avatar?: string; gender?: 'male' | 'female' | 'other' | 'unknown' };
  onProposeExchange: (proposal: ExchangeProposal) => Promise<void>;
}

export interface ExchangeProposal {
  sourceListingId: string;
  targetListingId?: string;
  proposerUsername: string;
  proposerName: string;
  offeredItem: {
    title: string;
    description: string;
    estimatedValuePi?: number;
    photos?: string[];
  };
  wantedItem: {
    title: string;
    description: string;
  };
  meetingPoint?: GeocodingResult;
  piCompensation?: number; // Opzionale: conguaglio in Pi se valori diversi
  message?: string;
  status: 'pending' | 'accepted' | 'rejected' | 'expired';
  createdAt: string;
}

const DEFAULT_MEETING_RADIUS_KM = 15;

export function ExchangeProposalModal({
  isOpen,
  onClose,
  sourceListing,
  currentUser,
  onProposeExchange,
}: ExchangeProposalModalProps) {
  const [step, setStep] = useState<'offer' | 'location' | 'review'>('offer');
  const [offeredTitle, setOfferedTitle] = useState('');
  const [offeredDescription, setOfferedDescription] = useState('');
  const [offeredValuePi, setOfferedValuePi] = useState<number | ''>('');
  const [meetingLocation, setMeetingLocation] = useState('');
  const [geocodingResult, setGeocodingResult] = useState<GeocodingResult | null>(null);
  const [geocoding, setGeocoding] = useState(false);
  const [piCompensation, setPiCompensation] = useState<number | ''>('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (meetingLocation.length >= 3) {
        geocodeLocation(meetingLocation);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [meetingLocation]);

  const geocodeLocation = async (query: string) => {
    if (query.length < 3) return;
    setGeocoding(true);
    try {
      const results = await fuzzyGeocode(query);
        setGeocodingResult(results);
    } catch (err) {
      console.warn('[ExchangeProposal] Geocoding failed:', err);
    } finally {
      setGeocoding(false);
    }
  };

  const handleNext = () => {
    if (step === 'offer') {
      if (!offeredTitle.trim() || !offeredDescription.trim()) {
        toast.error('Completa titolo e descrizione della tua offerta');
        return;
      }
      setStep('location');
    } else if (step === 'location') {
      setStep('review');
    }
  };

  const handleBack = () => {
    if (step === 'location') setStep('offer');
    else if (step === 'review') setStep('location');
  };

  const handleSubmit = async () => {
    if (!geocodingResult) {
      toast.error('Seleziona un punto di incontro valido');
      return;
    }

    setSubmitting(true);
    try {
      const proposal: ExchangeProposal = {
        sourceListingId: sourceListing.id,
        proposerUsername: currentUser.username,
        proposerName: currentUser.name,
        offeredItem: {
          title: offeredTitle.trim(),
          description: offeredDescription.trim(),
          estimatedValuePi: offeredValuePi ? Number(offeredValuePi) : undefined,
        },
        wantedItem: {
          title: sourceListing.have_description || sourceListing.want_description || 'Annuncio',
          description: sourceListing.have_description || sourceListing.want_description || '',
        },
        meetingPoint: geocodingResult,
        piCompensation: piCompensation ? Number(piCompensation) : undefined,
        message: message.trim() || undefined,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      await onProposeExchange(proposal);
      toast.success('Proposta di baratto inviata!');
      onClose();
    } catch (err) {
      console.error('[ExchangeProposal] Errore:', err);
      toast.error('Errore invio proposta. Riprova.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const steps = [
    { key: 'offer', label: 'Cosa offri', icon: RotateCcw },
    { key: 'location', label: 'Dove incontri', icon: MapPin },
    { key: 'review', label: 'Conferma', icon: CheckCircle2 },
  ];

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
        aria-labelledby="exchange-title"
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 20 }}
          className="w-full max-w-lg bg-gray-900 border border-gray-700 rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-700 bg-gray-950/50 sticky top-0 z-10">
            <h2 id="exchange-title" className="text-lg font-bold text-white flex items-center gap-2">
              <RotateCcw className="w-5 h-5 text-amber-400" />
              Proposta Baratto
            </h2>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-gray-800 text-gray-400 hover:text-white transition-colors"
              aria-label="Chiudi"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Progress Steps */}
          <div className="px-4 py-3 border-b border-gray-700 bg-gray-950/30 sticky top-14 z-10">
            <div className="flex items-center justify-between">
              {steps.map((s, i) => {
                const isActive = steps.findIndex(st => st.key === step) >= i;
                const isCurrent = s.key === step;
                return (
                  <div key={s.key} className="flex flex-col items-center flex-1 relative">
                    {i > 0 && (
                      <div
                        className="absolute top-3 left-0 w-full h-1 -ml-2 z-0"
                        style={{ background: isActive ? 'linear-gradient(90deg, #10b981, #f59e0b)' : '#374151' }}
                      />
                    )}
                    <div
                      className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                        isCurrent
                          ? 'bg-amber-400 text-black ring-2 ring-amber-400/50 ring-offset-2 ring-offset-gray-900'
                          : isActive
                          ? 'bg-emerald-500 text-white'
                          : 'bg-gray-700 text-gray-500'
                      }`}
                    >
                      {isActive && !isCurrent ? <CheckCircle2 className="w-4 h-4" /> : <s.icon className="w-4 h-4" />}
                    </div>
                    <span className={`text-xs mt-1 font-medium ${isActive ? 'text-white' : 'text-gray-500'}`}>
                      {s.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Step 1: Cosa offri */}
            {step === 'offer' && (
              <motion.div
                key="offer"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <div className="bg-gray-800/50 rounded-xl p-3 border border-gray-700 mb-4">
                  <div className="flex items-center gap-2 text-sm mb-2">
                    <ArrowRight className="w-4 h-4 text-amber-400" />
                    <span className="font-medium text-white">Vuoi:</span>
                    <span className="text-gray-300">{sourceListing.have_description || sourceListing.want_description}</span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="offered-title" className="block text-sm font-medium text-gray-200 mb-2">
                      Titolo offerta *
                    </label>
                    <input
                      id="offered-title"
                      type="text"
                      value={offeredTitle}
                      onChange={(e) => setOfferedTitle(e.target.value)}
                      placeholder="Es. Trapano a percussione Makita 18V"
                      className="w-full bg-gray-800 border border-gray-700 rounded-xl p-3 text-white placeholder-gray-500 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                      maxLength={100}
                    />
                  </div>

                  <div>
                    <label htmlFor="offered-desc" className="block text-sm font-medium text-gray-200 mb-2">
                      Descrizione *
                    </label>
                    <textarea
                      id="offered-desc"
                      value={offeredDescription}
                      onChange={(e) => setOfferedDescription(e.target.value)}
                      rows={3}
                      placeholder="Condizioni, accessori inclusi, eventuali difetti..."
                      className="w-full bg-gray-800 border border-gray-700 rounded-xl p-3 text-white placeholder-gray-500 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none resize-none"
                      maxLength={500}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="offered-value" className="block text-sm font-medium text-gray-200 mb-2">
                        Valore stimato (π) <span className="text-gray-500 font-normal">(opzionale)</span>
                      </label>
                      <input
                        id="offered-value"
                        type="number"
                        step="0.1"
                        min="0"
                        value={offeredValuePi}
                        onChange={(e) => setOfferedValuePi(e.target.value ? Number(e.target.value) : '')}
                        placeholder="Es. 50"
                        className="w-full bg-gray-800 border border-gray-700 rounded-xl p-3 text-white placeholder-gray-500 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="pi-comp" className="block text-sm font-medium text-gray-200 mb-2">
                        Conguaglio Pi <span className="text-gray-500 font-normal">(opzionale)</span>
                      </label>
                      <div className="relative">
                        <input
                          id="pi-comp"
                          type="number"
                          step="0.1"
                          min="0"
                          value={piCompensation}
                          onChange={(e) => setPiCompensation(e.target.value ? Number(e.target.value) : '')}
                          placeholder="Es. 5"
                          className="w-full bg-gray-800 border border-gray-700 rounded-xl p-3 text-white placeholder-gray-500 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none pl-8"
                        />
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-400 font-bold">π</span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">Se la tua offerta vale meno, aggiungi Pi per pareggiare</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Step 2: Luogo incontro */}
            {step === 'location' && (
              <motion.div
                key="location"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <div className="space-y-4">
                  <div>
                    <label htmlFor="meeting-location" className="block text-sm font-medium text-gray-200 mb-2 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-amber-400" />
                      Punto di incontro *
                    </label>
                    <div className="relative">
                      <input
                        id="meeting-location"
                        type="text"
                        value={meetingLocation}
                        onChange={(e) => {
                          setMeetingLocation(e.target.value);
                          setGeocodingResult(null);
                        }}
                        placeholder="Città, quartiere, piazza, landmark... (es. Piazza Duomo, Milano)"
                        className="w-full bg-gray-800 border border-gray-700 rounded-xl p-3 text-white placeholder-gray-500 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none pr-12"
                      />
                      {geocoding && (
                        <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 animate-spin text-amber-400" />
                      )}
                      {geocodingResult && !geocoding && (
                        <CheckCircle2 className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-emerald-400" />
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Privacy: viene calcolato il centroide dell'area, non l'indirizzo esatto.
                      Raggio incontro suggerito: {DEFAULT_MEETING_RADIUS_KM}km.
                    </p>
                  </div>

                  {geocodingResult && (
                    <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3">
                      <div className="flex items-center gap-2 text-sm mb-2">
                        <MapPin className="w-4 h-4 text-emerald-400" />
                        <span className="font-medium text-emerald-300">Punto incontro confermato</span>
                        <Sparkles className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div className="text-sm text-gray-300 font-mono">
                        {geocodingResult.displayName}
                      </div>
                      <div className="text-xs text-gray-500 mt-1 flex items-center gap-2">
                        <span>Precisione: {geocodingResult.accuracyLevel}</span>
                        <span>•</span>
                        <span>Coords: {geocodingResult.lat.toFixed(4)}, {geocodingResult.lng.toFixed(4)}</span>
                        {geocodingResult.isFuzzyCentroid && (
                          <>
                            <span>•</span>
                            <span className="text-amber-400">Centroide area (privacy)</span>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="bg-gray-800/50 rounded-xl p-3 border border-gray-700">
                    <label htmlFor="exchange-message" className="block text-sm font-medium text-gray-200 mb-2">
                      Messaggio per il proponente (opzionale)
                    </label>
                    <textarea
                      id="exchange-message"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      rows={3}
                      placeholder="Es. Disponibile weekend mattina, preferisco luogo pubblico..."
                      className="w-full bg-gray-800 border border-gray-700 rounded-xl p-3 text-white placeholder-gray-500 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none resize-none"
                      maxLength={300}
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {/* Step 3: Review */}
            {step === 'review' && (
              <motion.div
                key="review"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <div className="space-y-4">
                  <div className="bg-gray-800/50 rounded-xl p-4 border border-gray-700">
                    <h4 className="font-semibold text-white mb-3 flex items-center gap-2">
                      <RotateCcw className="w-5 h-5 text-amber-400" />
                      Riepilogo proposta
                    </h4>
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-400">Offri:</span>
                        <span className="font-medium text-white">{offeredTitle}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">Valore:</span>
                        <span className="font-medium text-amber-400">{offeredValuePi ? `${offeredValuePi}π` : 'Non specificato'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">Vuoi:</span>
                        <span className="font-medium text-white truncate max-w-[200px]">{sourceListing.have_description || sourceListing.want_description}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">Incontro:</span>
                        <span className="font-medium text-emerald-400 truncate max-w-[200px]">{geocodingResult?.displayName || 'Non selezionato'}</span>
                      </div>
                      {piCompensation && (
                        <div className="flex justify-between text-amber-400">
                          <span className="text-gray-400">Conguaglio:</span>
                          <span className="font-medium">{piCompensation}π</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
                    <div className="flex items-start gap-2 text-sm">
                      <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                      <div className="text-gray-300">
                        <p className="font-medium">Regole baratto Have2Want:</p>
                        <ul className="list-disc list-inside mt-1 space-y-1 text-xs">
                          <li>Incontro solo in luoghi pubblici certificati (piazza, stazione, biblioteca)</li>
                          <li>Verifica oggetto prima dello scambio - niente rimborsi dopo</li>
                          <li>Entrambe le parti confermano via chat prima dell'incontro</li>
                          <li>Conguaglio Pi opzionale: si paga all'incontro dopo verifica</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Proposer info */}
            <div className="bg-gray-800/30 rounded-xl p-3 border border-gray-700/50">
              <div className="flex items-center gap-3">
                <AvatarUtenteChat
                  name={currentUser.name}
                  username={currentUser.username}
                  gender={currentUser.gender}
                  size="md"
                  showUsername
                />
                <div>
                  <p className="text-sm font-medium text-white">Proponente: {currentUser.name}</p>
                  <p className="text-xs text-gray-400">@{currentUser.username}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-4 border-t border-gray-700 bg-gray-950/50 sticky bottom-0">
            <div className="flex gap-2">
              {step !== 'offer' && (
                <button
                  onClick={handleBack}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 font-medium hover:bg-gray-700 hover:text-white transition-colors"
                >
                  Indietro
                </button>
              )}
              {step !== 'review' ? (
                <button
                  onClick={handleNext}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 text-black font-bold hover:bg-amber-400 transition-colors flex items-center justify-center gap-2"
                >
                  Avanti
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={handleSubmit}
                  disabled={submitting || !geocodingResult}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#00ff66] text-black font-bold hover:bg-[#00e65e] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Invio...
                    </>
                  ) : (
                    <>
                      Invia Proposta
                      <CheckCircle2 className="w-4 h-4" />
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

export default ExchangeProposalModal;