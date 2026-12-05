// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
import React, { useState, useEffect } from 'react';
import { CloudSun, Store, ShoppingBag, X, ChevronRight, Sparkles, MapPin, Mic, Globe, Zap, LifeBuoy, Megaphone, Satellite, Compass, Shield, Map, ShieldAlert, Cpu, Music, Video, Megaphone as MegaphoneIcon, Radio, Store as StoreIcon, Building2 as Building2Icon } from 'lucide-react';
import LiveWeatherModal from './LiveWeatherModal';
import SpacecraftInspectorModal from './SpacecraftInspectorModal';
import WorldEmergencyModal from './WorldEmergencyModal';
import PiChatUnifiedHub from './PiChatUnifiedHub';
import MerchantDetailModal from './MerchantDetailModal';
import VetrinaKmZero from './VetrinaKmZero';
import { GlobalMarketplaceView } from './GlobalMarketplaceView';
import { ExternalListings } from './ExternalListings';
import BusinessSponsorModal from './BusinessSponsorModal';
import CreativeStudio from './CreativeStudio';
import DefiancePulseHub from './DefiancePulseHub';
import { ActionFlowHubModal } from './ActionFlowHubModal';
import { SupplyCompareHub } from './SupplyCompareHub';
import { RegisterShopModal } from '@/components/RegisterShopModal';
import Urbano3D from './Urbano3D';
import { SatelliteId, satelliteEngine, SATELLITE_TO_CHANNEL, SATELLITE_TO_COMPONENT } from '@/lib/satelliteModularEngine';

interface OrbitalSatellitesHubProps {
  currentUser?: any;
  country?: any;
  onOpenChat?: (merchantId: string) => void;
  onTogglePolitical?: () => void;
  isPoliticalActive?: boolean;
  onToggleWeather?: () => void;
  isWeatherActive?: boolean;
  onOpenSatelliteChannel?: (channel: string) => void;
  onOpenDefiancePulse?: () => void;
  /** Modalità inline: rende i canali senza fixed inset-0, per paginazione fluida su sfondo LED */
  inline?: boolean;
}

type ChannelId =
  | 'WEATHER'
  | 'KMZERO'
  | 'CHAT'
  | 'SUPERMARKET'
  | 'EXTERNAL'
  | 'BUSINESS_ADS'
  | 'MAP'
  | 'EMERGENCY'
  | 'ACTIONFLOW'
  | 'DEFIANCE_PULSE'
  | 'CREATOR_ADS'
  | 'PUBLISH_STORE'
  | 'SUPPLY_COMPARE'
  | null;

interface ChannelWrapperProps {
  children: React.ReactNode;
  title: string;
  icon: string;
  color: string;
  onClose: () => void;
  inline?: boolean;
}

const ChannelWrapper: React.FC<ChannelWrapperProps> = ({ children, title, icon, color, onClose, inline }) => {
  if (inline) {
    return (
      <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl overflow-hidden animate-in fade-in duration-200">
        <div className="sticky top-0 z-10 bg-zinc-900/95 border-b border-zinc-800 px-4 py-3 flex items-center justify-between backdrop-blur-md">
          <div className="flex items-center gap-2">
            <span className="text-lg">{icon}</span>
            <span className="text-xs font-black text-white uppercase tracking-wider">{title}</span>
          </div>
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer">
            <X className="w-4 h-4" />
            <span>Chiudi</span>
          </button>
        </div>
        <div className="p-4 max-w-full">{children}</div>
      </div>
    );
  }
  return (
    <div className="fixed inset-0 z-50 bg-slate-950 overflow-y-auto animate-in fade-in duration-200">
      <div className="sticky top-0 z-40 bg-slate-900/95 border-b border-slate-800 px-4 py-3 flex items-center justify-between backdrop-blur-md">
        <div className="flex items-center gap-2">
          <span className="text-lg">{icon}</span>
          <span className="text-xs font-black text-white uppercase tracking-wider">{title}</span>
        </div>
        <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer">
          <X className="w-4 h-4" />
          <span>Chiudi</span>
        </button>
      </div>
      <div className="max-w-7xl mx-auto p-4">{children}</div>
    </div>
  );
};

export default function OrbitalSatellitesHub({
  currentUser,
  country,
  onOpenChat,
  onTogglePolitical,
  isPoliticalActive = false,
  onToggleWeather,
  isWeatherActive: isWeatherActiveProp = true,
  onOpenSatelliteChannel,
  onOpenDefiancePulse,
  inline = false,
}: OrbitalSatellitesHubProps) {
  const [activeChannel, setActiveChannel] = useState<ChannelId>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isFleetModalOpen, setIsFleetModalOpen] = useState(false);
  const [selectedSatForFleet, setSelectedSatForFleet] = useState<SatelliteId | null>(null);
  const [fleetTab, setFleetTab] = useState<'INSPECTOR' | 'CONTROLS'>('CONTROLS');
  const [satelliteStates, setSatelliteStates] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const unsubscribe = satelliteEngine.subscribe((states) => {
      setSatelliteStates(states as Record<string, boolean>);
    });
    return unsubscribe;
  }, []);

  const isSatelliteOn = (satId?: SatelliteId) => !satId || satelliteStates[satId] !== false;

  const isWeatherActive = satelliteStates['METEO_SAT'] ?? isWeatherActiveProp;

  const channels = [
    {
      id: 'WEATHER' as const,
      satId: 'METEO_SAT' as SatelliteId,
      name: 'METEO — Clima & Radar Live',
      desc: 'Previsioni Open-Meteo, radar 3D, allerte per ogni territorio',
      icon: CloudSun,
      color: 'from-sky-500 to-blue-600',
      badge: isWeatherActive ? 'LIVE 3D' : 'PAUSA',
      badgeColor: isWeatherActive ? 'bg-sky-500/20 text-sky-300 border-sky-500/40' : 'bg-zinc-800 text-zinc-400',
    },
    {
      id: 'KMZERO' as const,
      satId: 'KM0_SAT' as SatelliteId,
      name: 'KM 0 — Filiera Corta',
      desc: 'Produttori locali, agricoltori, filiera corta a chilometro zero',
      icon: Store,
      color: 'from-emerald-500 to-teal-600',
      badge: 'PRODUTTORI LOCALI',
      badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    },
    {
      id: 'SUPERMARKET' as const,
      satId: 'GLOBAL_MARKET_SAT' as SatelliteId,
      name: 'PRODOTTI DEL MONDO — Marketplace Interno',
      desc: 'Annunci utenti HAVE2WANT, compravendita P2P, pagamenti Pi',
      icon: ShoppingBag,
      color: 'from-amber-500 to-orange-600',
      badge: 'Mercato Interno',
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    },
    {
      id: 'EXTERNAL' as const,
      satId: 'EXTERNAL_MARKET_SAT' as SatelliteId,
      name: 'MARKETPLACE ESTERNI — Canali Esterni',
      desc: 'Ricerca prodotti Amazon/eBay, link affiliati, commissioni crypto',
      icon: Globe,
      color: 'from-amber-500 to-yellow-600',
      badge: 'Mercato Esterno',
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    },
    {
      id: 'CHAT' as const,
      satId: 'PI_CHAT_SAT' as SatelliteId,
      name: 'CHAT & VIDEOCHAT — Comunicazione Diretta',
      desc: 'Chat privata, note vocali, gruppi quartiere e videochiamate P2P (PiChatUnifiedHub + VideoChatModal)',
      icon: Mic,
      color: 'from-emerald-500 to-green-600',
      badge: 'Chat & Videochiamate',
      badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    },
    {
      id: 'BUSINESS_ADS' as const,
      satId: 'BUSINESS_ADS_SAT' as SatelliteId,
      name: 'CREAZIONE PUBBLICITÀ — Vetrine Sponsorizzate',
      desc: 'Area VIP a pagamento per creare pubblicità, volantini e PIN luminosi (anche con AI)',
      icon: Megaphone,
      color: 'from-purple-500 to-fuchsia-600',
      badge: 'Pubblicità VIP',
      badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    },
    {
      id: 'MAP' as const,
      satId: 'MAP_SAT' as SatelliteId,
      name: 'MAPPA 3D — Navigazione & Territorio',
      desc: 'GPS, stradario 360°, webcam, meteo percorso e radar prossimità (interno). Giunzioni: Urbano3D, StreetView360Modal, LiveWebcamsModal, Google3DUrbanLayer, RadarProximityModal.',
      icon: Map,
      color: 'from-cyan-500 to-blue-600',
      badge: 'NAVIGAZIONE REALE',
      badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    },
    {
      id: 'EMERGENCY' as const,
      satId: 'SOCCORSO_SAT' as SatelliteId,
      name: 'SOCCORSO — Emergenze & Mutuo Aiuto',
      desc: 'Numeri utili e di emergenza globali per Paese',
      icon: ShieldAlert,
      color: 'from-red-500 to-rose-600',
      badge: 'EMERGENZA GLOBALE',
      badgeColor: 'bg-red-500/20 text-red-300 border-red-500/40',
    },
    {
      id: 'DEFIANCE_PULSE' as const,
      satId: 'DEFIANCE_PULSE_SAT' as SatelliteId,
      name: 'DEFIANCE PULSE — Multimedia AI (Creator, Music, Video)',
      desc: 'Canale video, musica e creazione video AI (senza pubblicità commerciale)',
      icon: Cpu,
      color: 'from-rose-500 to-pink-600',
      badge: 'Contenuti AI',
      badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    },
    {
      id: 'ACTIONFLOW' as const,
      satId: 'ACTIONFLOW_SAT' as SatelliteId,
      name: 'ACTIONFLOW HUB — Portal Applicazioni Esterne',
      desc: 'Ponte per collegare fino a 3 app esterne',
      icon: Zap,
      color: 'from-violet-500 to-purple-600',
      badge: 'Missioni',
      badgeColor: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
    },
    {
      id: 'EXTERNAL' as const,
      satId: 'EXTERNAL_MARKET_SAT' as SatelliteId,
      name: 'MARKETPLACE ESTERNI — Canali Esterni',
      desc: 'Market globali filtrati per Paese, partner convenzionati, card prepagate e link di affiliazione',
      icon: Globe,
      color: 'from-amber-500 to-yellow-600',
      badge: 'Mercato Esterno',
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    },
    {
      id: 'CREATOR_ADS' as const,
      satId: 'CREATOR_ADS_SAT' as SatelliteId,
      name: 'CREATOR ADS — Pubblicità VIP a Pagamento',
      desc: 'Area VIP a pagamento per creare pubblicità, volantini e PIN luminosi (anche con AI)',
      icon: MegaphoneIcon,
      color: 'from-amber-500 to-yellow-600',
      badge: 'Pubblicità VIP',
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    },
    {
      id: 'PUBLISH_STORE' as const,
      satId: 'PUBLISH_STORE_SAT' as SatelliteId,
      name: 'PUBLISH & STORE — Vetrina Pubblica',
      desc: 'Vetrina pubblica per visionare negozi, professionisti e attività sul globo',
      icon: StoreIcon,
      color: 'from-violet-500 to-amber-500',
      badge: 'VETRINA PUBBLICA',
      badgeColor: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
    },
    {
      id: 'SUPPLY_COMPARE' as const,
      satId: 'SUPPLY_COMPARE_SAT' as SatelliteId,
      name: 'Prodotti & Servizi / Fornitori & Filiere',
      desc: 'Confronto oggettivo di prodotti, servizi, filiere e fornitori diretti nel mondo (fabbriche, stabilimenti, distributori diretti)',
      icon: Building2Icon,
      color: 'from-teal-500 to-emerald-600',
      badge: 'Fornitori Diretti',
      badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
    },
  ];

  const handleChannelClick = (chan: typeof channels[0]) => {
    setActiveChannel(chan.id);
    setIsMenuOpen(false);
    if (onOpenSatelliteChannel) {
      onOpenSatelliteChannel(chan.id);
    }
  };

  return (
    <>
      {/* Pulsante Canali Territoriali nell'Area di Navigazione */}
      <div className="relative">
        <button
          id="btn-orbital-satellites-menu"
          type="button"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer transition-all shadow-lg border ${
            isMenuOpen
              ? 'bg-[#00ff66] text-black border-[#00ff66] shadow-[#00ff66]/20'
              : 'bg-zinc-950/90 hover:bg-zinc-900 text-white border-zinc-700/80 hover:border-zinc-500'
          }`}
          title="Canali Territoriali: 12 Satelliti Ufficiali"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00ff66] opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#00ff66]"></span>
          </span>
          <span className="font-black tracking-wide">CANALI TERRITORIALI</span>
        </button>

        {/* Dropdown Menu when clicked */}
        {isMenuOpen && (
          <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 bg-zinc-950/98 border border-zinc-800 rounded-2xl p-3 shadow-2xl z-50 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2.5 mb-2.5">
              <div className="flex items-center gap-2">
                <span className="text-base">🌐</span>
                <div>
                  <h4 className="text-xs font-black text-white uppercase tracking-wider">Canali & Servizi Territoriali</h4>
                  <p className="text-[10px] text-zinc-400">12 Satelliti Ufficiali</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMenuOpen(false)}
                className="p-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white text-xs"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 🛰️ Centro Controllo Flotta */}
            <div className="mb-2.5">
              <button
                type="button"
                onClick={() => {
                  setFleetTab('CONTROLS');
                  setIsFleetModalOpen(true);
                  setIsMenuOpen(false);
                }}
                className="w-full p-2.5 rounded-xl bg-gradient-to-r from-emerald-950/80 via-zinc-900 to-sky-950/80 hover:from-emerald-900/90 hover:to-sky-900/90 border border-emerald-500/40 hover:border-emerald-400 transition-all flex items-center justify-between group cursor-pointer shadow-lg shadow-emerald-950/40"
              >
                <div className="flex items-center gap-2.5 text-left">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
                    <Satellite className="w-4 h-4 text-emerald-300 animate-pulse" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-white">CONTROLLO FLOTTA 12 SATELLITI</span>
                      <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-emerald-400 text-black">9 PRESET</span>
                    </div>
                    <p className="text-[10px] text-zinc-300">Interruttori ON/OFF, Ispezione 3D, orbite ed azionamenti</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-emerald-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>
            </div>

            <div className="space-y-2">
              {channels.map((chan, idx) => {
                const Icon = chan.icon;
                return (
                  <button
                    key={chan.id}
                    type="button"
                    onClick={() => handleChannelClick(chan)}
                    className="w-full text-left p-2.5 rounded-xl bg-zinc-900/60 hover:bg-zinc-850 border border-zinc-800/70 hover:border-zinc-700 transition-all flex items-center justify-between group cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${chan.color} flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform`}>
                        <Icon className="w-5 h-5 text-white" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-white truncate">{idx + 1}. {chan.name}</span>
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${isSatelliteOn(chan.satId) ? chan.badgeColor : 'bg-zinc-800 text-zinc-500 border-zinc-700'}`}>
                            {isSatelliteOn(chan.satId) ? chan.badge : 'SPENTO'}
                          </span>
                        </div>
                        <p className="text-[10px] text-zinc-400 line-clamp-1">{chan.desc}</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>
                );
              })}
            </div>

            {/* Interruttori diretti dei 10+1 satelliti */}
            <div className="mt-3 pt-2.5 border-t border-zinc-800/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-black text-zinc-300 uppercase tracking-wider">Satelliti · ON/OFF</span>
                <span className="text-[9px] font-black text-[#00ff66]">
                  {satelliteEngine.getActiveCount()}/{satelliteEngine.getTotalCount()} ATTIVI
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {satelliteEngine.getAllSatellites().map((sat) => (
                  <button
                    key={sat.id}
                    type="button"
                    onClick={() => satelliteEngine.toggleSatellite(sat.id)}
                    className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-[10px] font-bold transition-all cursor-pointer ${
                      satelliteStates[sat.id]
                        ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                        : 'bg-zinc-900/60 border-zinc-800 text-zinc-500'
                    }`}
                    title={`${sat.name} · ${sat.codeName}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${satelliteStates[sat.id] ? 'bg-[#00ff66]' : 'bg-zinc-600'}`} />
                    <span className="truncate">{sat.name}</span>
                    <span className="ml-auto text-[8px] font-black">{satelliteStates[sat.id] ? 'ON' : 'OFF'}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Controls Section inside the menu */}
            <div className="mt-3 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-400">
              <span className="text-[10px]">Piattaforma P2P Senza Intermediari</span>
              <span className="text-[10px] font-black text-[#00ff66]">100% Zero Fiat • Pi Network</span>
            </div>
          </div>
        )}
      </div>



      {/* CANALE: METEO & RADAR TERRITORIO */}
      {activeChannel === 'WEATHER' && (
        <ChannelWrapper title="METEO — CLIMA & RADAR LIVE" icon="🌤️" color="sky" onClose={() => setActiveChannel(null)} inline={inline}>
          <LiveWeatherModal
            isOpen={true}
            onClose={() => setActiveChannel(null)}
            weather={null}
            place={null}
            country={country || null}
            onAlertToEmergency={() => {}}
          />
        </ChannelWrapper>
      )}

      {/* CANALE: VETRINA KM ZERO */}
      {activeChannel === 'KMZERO' && (
        <ChannelWrapper title="KM 0 — FILIERA CORTA" icon="🌾" color="emerald" onClose={() => setActiveChannel(null)} inline={inline}>
          <VetrinaKmZero isOpen={true} onClose={() => setActiveChannel(null)} currentUser={currentUser} />
        </ChannelWrapper>
      )}

      {/* CANALE: PRODOTTI DEL MONDO (Marketplace Interno) */}
      {activeChannel === 'SUPERMARKET' && (
        <ChannelWrapper title="PRODOTTI DEL MONDO — MARKETPLACE INTERNO" icon="🛒" color="amber" onClose={() => setActiveChannel(null)} inline={inline}>
          <GlobalMarketplaceView onBack={() => setActiveChannel(null)} currentUser={currentUser} />
        </ChannelWrapper>
      )}

      {/* CANALE: MARKETPLACE ESTERNI */}
      {activeChannel === 'EXTERNAL' && (
        <ChannelWrapper title="MARKETPLACE ESTERNI — CANALI ESTERNI" icon="🌐" color="amber" onClose={() => setActiveChannel(null)} inline={inline}>
          <ExternalListings country={country?.code || 'GLOBAL'} query="" />
        </ChannelWrapper>
      )}

      {/* CANALE: CHAT & VIDEOCHAT */}
      {activeChannel === 'CHAT' && (
        <ChannelWrapper title="CHAT & VIDEOCHAT — COMUNICAZIONE DIRETTA" icon="💬" color="emerald" onClose={() => setActiveChannel(null)} inline={inline}>
          <PiChatUnifiedHub currentUser={currentUser} onOpenChat={onOpenChat} />
        </ChannelWrapper>
      )}

      {/* CANALE: CREAZIONE PUBBLICITÀ */}
      {activeChannel === 'BUSINESS_ADS' && (
        <ChannelWrapper title="CREAZIONE PUBBLICITÀ — VETRINE SPONSORIZZATE" icon="🏪" color="purple" onClose={() => setActiveChannel(null)} inline={inline}>
          <BusinessSponsorModal
            isOpen={true}
            onClose={() => setActiveChannel(null)}
            onAddSponsoredBusiness={() => setActiveChannel(null)}
            currentLocation={{ lat: country?.lat || 0, lng: country?.lng || 0, city: country?.name || '', region: country?.name || '', countryCode: country?.code || '' }}
          />
        </ChannelWrapper>
      )}

      {/* CANALE: MAPPA 3D — Navigazione Unificata */}
      {activeChannel === 'MAP' && (
        <ChannelWrapper title="MAPPA 3D — NAVIGAZIONE & TERRITORIO" icon="🗺️" color="cyan" onClose={() => setActiveChannel(null)} inline={inline}>
          <div className="h-[70vh] w-full overflow-hidden rounded-xl">
            <Urbano3D
              centroLat={country?.lat || 41.9028}
              centroLng={country?.lng || 12.4964}
              lat={country?.lat || 41.9028}
              lng={country?.lng || 12.4964}
              countryName={country?.name || 'Territorio'}
              activeChannel="MAP"
              onLocationChange={() => {}}
              onBazarSelect={() => {}}
              onSelectListing={() => {}}
              selectedListing={null}
              onHandshake={() => {}}
              onBackToGlobe={() => {}}
            />
          </div>
        </ChannelWrapper>
      )}

      {/* CANALE: SOCCORSO — Emergenze */}
      {activeChannel === 'EMERGENCY' && (
        <ChannelWrapper title="SOCCORSO — EMERGENZE & MUTUO AIUTO" icon="🚨" color="red" onClose={() => setActiveChannel(null)} inline={inline}>
          <WorldEmergencyModal isOpen={true} onClose={() => setActiveChannel(null)} />
        </ChannelWrapper>
      )}

      {/* CANALE: ACTIONFLOW HUB */}
      {activeChannel === 'ACTIONFLOW' && (
        <ChannelWrapper title="ACTIONFLOW HUB — MISSIONI & AIRDROP" icon="🎮" color="violet" onClose={() => setActiveChannel(null)} inline={inline}>
          <ActionFlowHubModal
            isOpen={true}
            onClose={() => setActiveChannel(null)}
            sponsoredBusinesses={[]}
            userCoords={country?.lat ? { lat: country.lat, lng: country.lng } : null}
          />
        </ChannelWrapper>
      )}

      {/* CANALE: DEFIANCE PULSE */}
      {activeChannel === 'DEFIANCE_PULSE' && (
        <ChannelWrapper title="DEFIANCE PULSE — MULTIMEDIA AI (4 AREE)" icon="⚡" color="violet" onClose={() => setActiveChannel(null)} inline={inline}>
          <DefiancePulseHub
            isOpen={true}
            onClose={() => setActiveChannel(null)}
            currentUser={currentUser}
            inline={true}
          />
        </ChannelWrapper>
      )}

      {/* CANALE: CREATOR ADS — Pubblicità VIP a Pagamento */}
      {activeChannel === 'CREATOR_ADS' && (
        <ChannelWrapper title="CREATOR ADS — PUBBLICITÀ VIP A PAGAMENTO" icon="📢" color="rose" onClose={() => setActiveChannel(null)} inline={inline}>
          <CreativeStudio
            isOpen={true}
            onClose={() => setActiveChannel(null)}
            currentUserId={currentUser?.id || 'current_user'}
            onExport={() => setActiveChannel(null)}
          />
        </ChannelWrapper>
      )}

      {/* CANALE: PUBLISH & STORE — Vetrina Pubblica */}
      {activeChannel === 'PUBLISH_STORE' && (
        <ChannelWrapper title="PUBLISH & STORE — VETRINA PUBBLICA" icon="🏪" color="emerald" onClose={() => setActiveChannel(null)} inline={inline}>
          <RegisterShopModal isOpen={true} onClose={() => setActiveChannel(null)} onRegister={() => setActiveChannel(null)} />
        </ChannelWrapper>
      )}

      {/* CANALE: SUPPLY_COMPARE — Prodotti & Servizi / Fornitori & Filiere */}
      {activeChannel === 'SUPPLY_COMPARE' && (
        <ChannelWrapper title="PRODOTTI & SERVIZI / FORNITORI & FILIERE" icon="🏭" color="teal" onClose={() => setActiveChannel(null)} inline={inline}>
          <SupplyCompareHub onBack={() => setActiveChannel(null)} currentUser={currentUser} />
        </ChannelWrapper>
      )}

      {/* 🛰️ MODALE CONTROLLO FLOTTA & ISPEZIONE 3D */}
      <SpacecraftInspectorModal
        isOpen={isFleetModalOpen}
        selectedSatelliteId={selectedSatForFleet}
        initialTab={fleetTab}
        onClose={() => setIsFleetModalOpen(false)}
        onLaunchChannel={(satId) => {
          setIsFleetModalOpen(false);
          satelliteEngine.setSatelliteActive(satId, true);
          if (onOpenSatelliteChannel) {
            onOpenSatelliteChannel(SATELLITE_TO_CHANNEL[satId]);
            return;
          }
          const channel = SATELLITE_TO_CHANNEL[satId];
          if (channel) setActiveChannel(channel as ChannelId);
        }}
        onSelectSatellite={(satId) => setSelectedSatForFleet(satId)}
      />
    </>
  );
}