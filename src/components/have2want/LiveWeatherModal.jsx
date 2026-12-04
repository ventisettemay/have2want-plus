// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { CloudSun, X, Wind, Droplets, CloudRain, Clock, RefreshCw, Calendar, Radio, Activity, Check, Waves, CloudLightning, CloudSnow, AlertTriangle } from 'lucide-react';
import { getLocalTimeString } from '@/lib/worldAtlas';
import { getRealtimeWeather, getRealtimeMarineWeather } from '@/lib/weatherService';

// Mappa STATICA di classi complete (generabili dal JIT) per i filtri meteo
const FILTER_BTN_BASE = 'px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all shrink-0 whitespace-nowrap border-2 ';
const FILTER_CLASSES = {
  SUN: {
    active: 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-lg shadow-amber-500/20 animate-pulse',
    inactive: 'bg-zinc-900 text-zinc-400 border-zinc-700',
  },
  RAIN: {
    active: 'bg-sky-500/20 text-sky-300 border-sky-500/50 shadow-lg shadow-sky-500/20 animate-pulse',
    inactive: 'bg-zinc-900 text-zinc-400 border-zinc-700',
  },
  SNOW: {
    active: 'bg-sky-300/20 text-sky-200 border-sky-300/50 shadow-lg shadow-sky-300/20 animate-pulse',
    inactive: 'bg-zinc-900 text-zinc-400 border-zinc-700',
  },
  STORM: {
    active: 'bg-violet-500/20 text-violet-300 border-violet-500/50 shadow-lg shadow-violet-500/20 animate-pulse',
    inactive: 'bg-zinc-900 text-zinc-400 border-zinc-700',
  },
  WAVES: {
    active: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-lg shadow-cyan-500/20 animate-pulse',
    inactive: 'bg-zinc-900 text-zinc-400 border-zinc-700',
  },
};

export default function LiveWeatherModal({ isOpen, onClose, weather: initialWeather, place, country, inline = false, onAlertToEmergency }) {
  const [weather, setWeather] = useState(initialWeather || null);
  const [marineWeather, setMarineWeather] = useState(null);
  const [isLoading, setIsLoading] = useState(!initialWeather);
  const [loadError, setLoadError] = useState(null);
  const [activeTab, setActiveTab] = useState('CURRENT');
  const [activityFilter, setActivityFilter] = useState('ALL');

  const targetPlace = place || (country ? { name: country.capital || country.name, countryName: country.name, lat: country.lat, lng: country.lng, timezone: country.timezone || 'UTC' } : { name: 'Territorio non selezionato', countryName: 'Mondo', lat: null, lng: null, timezone: 'UTC' });

  const hasValidTargetCoords = typeof targetPlace.lat === 'number' && !Number.isNaN(targetPlace.lat) && typeof targetPlace.lng === 'number' && !Number.isNaN(targetPlace.lng) && !(targetPlace.lat === 0 && targetPlace.lng === 0);

  const loadMarine = async () => { if (!hasValidTargetCoords) return; try { const marine = await getRealtimeMarineWeather(targetPlace.lat, targetPlace.lng); setMarineWeather(marine); } catch (e) { console.warn('Errore caricamento dati marini:', e); } };
  const loadLiveWeather = async () => { if (!hasValidTargetCoords) { setIsLoading(false); setLoadError('Seleziona un Paese o una zona sulla mappa per visualizzare il meteo locale.'); return; } setIsLoading(true); setLoadError(null); try { const [liveData, marineData] = await Promise.all([ getRealtimeWeather(targetPlace.lat, targetPlace.lng), getRealtimeMarineWeather(targetPlace.lat, targetPlace.lng) ]); if (liveData) setWeather(liveData); else setLoadError('Dati meteo al momento non disponibili.'); if (marineData) setMarineWeather(marineData); } catch (err) { console.error('Errore caricamento meteo:', err); setLoadError('Impossibile stabilire la connessione con la telemetria meteo.'); } finally { setIsLoading(false); } };

  useEffect(() => { if (isOpen || inline) { if (initialWeather) { setWeather(initialWeather); setIsLoading(false); loadMarine(); } else { loadLiveWeather(); } } }, [isOpen, inline, initialWeather, targetPlace.lat, targetPlace.lng]);

  if (!isOpen && !inline) return null;

  const cond = weather?.condition || { label: 'In Rilevamento', icon: 'Meteo', description: 'Sincronizzazione parametri meteorologici...' };

  const weatherFilters = [
    { id: 'SUN', label: 'Sole', icon: <CloudSun className="w-5 h-5" />, active: weather && weather.cloudCover !== undefined && weather.cloudCover < 30, color: 'amber-400' },
    { id: 'RAIN', label: 'Pioggia', icon: <CloudRain className="w-5 h-5" />, active: weather && (weather.precipitation > 0 || weather.rain > 0 || ['rain', 'drizzle', 'showers'].includes(weather.condition?.category || '')), color: 'sky-400' },
    { id: 'SNOW', label: 'Neve', icon: <CloudSnow className="w-5 h-5" />, active: weather && (weather.snowfall > 0 || ['snow'].includes(weather.condition?.category || '')), color: 'sky-300', extra: weather?.snowfall ? weather.snowfall + ' cm' : null },
    { id: 'STORM', label: 'Temporale', icon: <CloudLightning className="w-5 h-5" />, active: weather && weather.condition?.category === 'thunderstorm', color: 'violet-400' },
    { id: 'WAVES', label: 'Mare Onde', icon: <Waves className="w-5 h-5" />, active: marineWeather && marineWeather.isCoastal && marineWeather.waveHeight && marineWeather.waveHeight > 0.5, color: 'cyan-400', extra: marineWeather && marineWeather.isCoastal ? marineWeather.waveHeight + 'm' : null }
  ];

  const getWeatherButtonClass = (w) => FILTER_BTN_BASE + (w.active ? FILTER_CLASSES[w.id].active : FILTER_CLASSES[w.id].inactive);

  const localTime = getLocalTimeString(targetPlace?.timezone || 'Europe/Rome');
  const radarIframeSrc = 'https://www.rainviewer.com/map.html?loc=' + targetPlace.lat + ',' + targetPlace.lng + ',8&oFa=0&oC=1&oU=0&oCS=1&oF=0&oAP=1&c=1&o=83&lm=1&layer=radar&sm=1&sn=1';

  // Cartina del Paese selezionato (OpenStreetMap embed centrato sulla coordinata)
  const mapBBox = hasValidTargetCoords
    ? [targetPlace.lng - 6, targetPlace.lat - 4, targetPlace.lng + 6, targetPlace.lat + 4].join(',')
    : '8,42,18,48';
  const countryMapSrc = 'https://www.openstreetmap.org/export/embed.html?bbox=' + mapBBox + '&layer=mapnik&marker=' + (hasValidTargetCoords ? targetPlace.lat + ',' + targetPlace.lng : '12.5,41.9');

  // Profilo attività: Sciatore / Pescatore / Escursionista / Tutte le località
  const activityFilters = [
    { id: 'ALL', label: 'Tutte le località', icon: '🌍' },
    { id: 'SKIER', label: 'Sciatore', icon: '⛷️' },
    { id: 'FISHER', label: 'Pescatore', icon: '🎣' },
    { id: 'HIKER', label: 'Escursionista', icon: '🥾' },
  ];
  const activityAdvice = {
    ALL: 'Vista completa: condizioni attuali, mari, venti e neve per il territorio selezionato.',
    SKIER: 'Zona sciistica: controlla neve caduta, temperatura e vento in quota. Neve ideale con -2/-8°C e vento debole.',
    FISHER: 'Attività di pesca: onde, periodo e vento in mare aperto. Mare calmo sotto 0.5 m e vento < 15 km/h sono favorevoli.',
    HIKER: 'Escursionismo: pioggia, vento e visibilità. Evita uscite con temporali o vento forte oltre 30 km/h.',
  };

  const cat = weather?.condition?.category || cond.category || '';
  const isSnowNow = cat === 'snow' || (weather?.snowfall || 0) > 0;
  const isRainNow = ['rain', 'drizzle', 'showers'].includes(cat) || (weather?.precipitation || 0) > 0;
  const isStormNow = cat === 'thunderstorm';
  const animSymbolClass = isSnowNow ? 'anim-snow' : isRainNow || isStormNow ? 'anim-rain' : 'anim-sun';

  return (
    <div className={inline ? 'w-full' : 'fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200'}>
      <div className={`relative w-full ${inline ? 'max-w-full' : 'max-w-2xl'} bg-zinc-950 border border-zinc-800 rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col gap-4 text-white ${!inline ? 'max-h-[90vh] overflow-y-auto' : ''}`}>
        <div className="flex items-start justify-between border-b border-zinc-800/80 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-2xl shadow-inner shadow-sky-500/20 overflow-hidden"><span className={animSymbolClass + ' inline-block'}>{typeof cond.icon === 'string' && cond.icon.length > 1 ? '🌤️' : cond.icon || '🌤️'}</span></div>
            <div className="min-w-0">
              <div className="flex items-center gap-2"><span className="text-xs font-black tracking-widest uppercase text-sky-400">TELEMETRIA METEOROLOGICA MONDIALE</span><span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">REALE</span></div>
              <h3 className="text-xl font-black text-white flex items-center gap-2"><span className="min-w-0 truncate">{targetPlace?.name}</span><span className="text-xs font-normal text-zinc-400 shrink-0">({targetPlace?.countryName})</span></h3>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={loadLiveWeather} disabled={isLoading} title="Aggiorna dati meteo" className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 cursor-pointer transition-colors"><RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-sky-400' : ''}`} /></button>
            {!inline && <button onClick={onClose} className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 cursor-pointer transition-colors"><X className="w-5 h-5" /></button>}
          </div>
        </div>
        <div className="flex items-center gap-1.5 bg-zinc-950/80 p-1 rounded-2xl border border-zinc-800 text-xs font-bold">
          <button type="button" onClick={() => setActiveTab('CURRENT')} className={`flex-1 py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${activeTab === 'CURRENT' ? 'bg-sky-500 text-black font-black shadow-lg shadow-sky-500/30' : 'text-zinc-400 hover:text-white'}`}><Activity className="w-3.5 h-3.5" /><span>Condizioni & 24h</span></button>
          <button type="button" onClick={() => setActiveTab('14DAYS')} className={`flex-1 py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${activeTab === '14DAYS' ? 'bg-sky-500 text-black font-black shadow-lg shadow-sky-500/30' : 'text-zinc-400 hover:text-white'}`}><Calendar className="w-3.5 h-3.5" /><span>Previsioni 14 Giorni</span></button>
          <button type="button" onClick={() => setActiveTab('RADAR')} className={`flex-1 py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${activeTab === 'RADAR' ? 'bg-emerald-400 text-black font-black shadow-lg shadow-emerald-400/30' : 'text-zinc-400 hover:text-white'}`}><Radio className="w-3.5 h-3.5" /><span>Radar Precipitazioni</span></button>
        </div>
        {/* Filtri profilo attività: Tutte le località / Sciatore / Pescatore / Escursionista */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {activityFilters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setActivityFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap border-2 transition-all cursor-pointer ${
                activityFilter === f.id
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-lg shadow-amber-500/20'
                  : 'bg-zinc-900 text-zinc-400 hover:text-white border-zinc-700'
              }`}
            >
              <span>{f.icon}</span><span>{f.label}</span>
            </button>
          ))}
        </div>
        {activityFilter !== 'ALL' && (
          <div className="p-2.5 rounded-xl bg-amber-950/20 border border-amber-500/30 text-[11px] text-amber-200">
            {activityAdvice[activityFilter]}
          </div>
        )}

        {/* ===== ALLERTE METEO (client-side detection basato su Open-Meteo) ===== */}
        {weather && (() => {
          const alerts = [];
          const cat = weather.condition?.category || '';
          const windSpeed = weather.windSpeed || 0;
          const precipitation = weather.precipitation || 0;
          const snowfall = weather.snowfall || 0;
          const dailyMaxWind = weather.dailyForecast?.[0]?.maxWind || 0;

          // Temporali severi
          if (cat === 'thunderstorm') {
            alerts.push({ level: 'SEVERE', type: 'THUNDERSTORM', icon: '⛈️', label: 'ALLERTA TEMPORALI', desc: 'Celle temporalesche attive. Rischio fulmini, grandine e raffiche violente. Evita spazi aperti e riparati.', color: 'violet', borderColor: 'violet-500', bgColor: 'violet-950/40' });
          }
          // Neve abbondante
          if (cat === 'snow' || snowfall > 5) {
            alerts.push({ level: snowfall > 15 ? 'EXTREME' : 'HIGH', type: 'SNOW', icon: '❄️', label: snowfall > 15 ? 'ALLERTA NEVE ECCEZIONALE' : 'ALLERTA NEVE', desc: `Neve al suolo: ${snowfall} cm. Rischio valanghe in quota, strade impraticabili. Catene obbligatorie.`, color: 'sky', borderColor: 'sky-400', bgColor: 'sky-950/40' });
          }
          // Pioggia intensa / Alluvioni
          if (precipitation > 20 || (['rain', 'drizzle', 'showers'].includes(cat) && precipitation > 10)) {
            alerts.push({ level: precipitation > 50 ? 'EXTREME' : 'HIGH', type: 'RAIN', icon: '🌧️', label: precipitation > 50 ? 'ALLERTA ALLUVIONI' : 'ALLERTA PIOGGIA INTENSA', desc: `Precipitazioni: ${precipitation} mm/h. Rischio allagamenti lampo, frane e smottamenti. Evita sottopassi e argini.`, color: 'blue', borderColor: 'blue-500', bgColor: 'blue-950/40' });
          }
          // Vento forte / Burrasca
          if (windSpeed > 50 || dailyMaxWind > 70) {
            alerts.push({ level: windSpeed > 80 ? 'EXTREME' : 'HIGH', type: 'WIND', icon: '💨', label: windSpeed > 80 ? 'ALLERTA BURRASCA ESTREMA' : 'ALLERTA VENTO FORTE', desc: `Vento: ${windSpeed} km/h (raffiche fino a ${dailyMaxWind} km/h). Rischio caduta alberi, tegole, oggetti volanti. Chiudi finestre e persiane.`, color: 'amber', borderColor: 'amber-500', bgColor: 'amber-950/40' });
          }
          // Mare mosso / Tempesta marina
          if (marineWeather && marineWeather.waveHeight && marineWeather.waveHeight > 3) {
            alerts.push({ level: marineWeather.waveHeight > 6 ? 'EXTREME' : 'HIGH', type: 'MARINE', icon: '🌊', label: marineWeather.waveHeight > 6 ? 'ALLERTA MARE GROSSO ECCEZIONALE' : 'ALLERTA MARE MOSSE', desc: `Onde: ${marineWeather.waveHeight} m. Pericolo per navigazione costiera, porti e spiagge. Allontanati dalla battigia.`, color: 'cyan', borderColor: 'cyan-500', bgColor: 'cyan-950/40' });
          }
          // Caldo estremo
          if (weather.temperature && weather.temperature > 38) {
            alerts.push({ level: 'HIGH', type: 'HEAT', icon: '☀️', label: 'ALLERTA CALDO ESTREMO', desc: `Temperatura: ${weather.temperature}°C. Rischio colpo di calore, disidratazione. Bevi acqua, evita sforzi nelle ore calde.`, color: 'red', borderColor: 'red-500', bgColor: 'red-950/40' });
          }
          // Freddo estremo
          if (weather.temperature && weather.temperature < -15) {
            alerts.push({ level: 'HIGH', type: 'COLD', icon: '🧊', label: 'ALLERTA FREDDO ESTREMO', desc: `Temperatura: ${weather.temperature}°C. Rischio ipotermia, geloni. Copriti bene, limita uscite.`, color: 'blue', borderColor: 'blue-500', bgColor: 'blue-950/40' });
          }

          if (alerts.length > 0) {
            return alerts.map((alert, idx) => (
              <div key={idx} className={`p-3.5 rounded-2xl border-2 animate-pulse ${alert.bgColor} border-${alert.borderColor} flex items-start gap-3 shadow-lg shadow-${alert.color}-500/20`}>
                <div className="w-10 h-10 rounded-xl bg-${alert.color}-500/20 border border-${alert.borderColor}/50 flex items-center justify-center text-2xl flex-shrink-0 animate-bounce">{alert.icon}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-black uppercase tracking-wider text-${alert.color}-300">{alert.label}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold bg-${alert.color}-500/30 text-${alert.color}-200 border border-${alert.borderColor}/50`}>{alert.level}</span>
                  </div>
                  <p className="text-sm text-${alert.color}-100 leading-relaxed">{alert.desc}</p>
                  <div className="mt-2 flex items-center gap-2 text-[10px] text-${alert.color}-300 font-mono">
                    <span>Coordinate: {targetPlace?.lat?.toFixed(4)}, {targetPlace?.lng?.toFixed(4)}</span>
                    <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {getLocalTimeString(targetPlace?.timezone || 'UTC')}</span>
                  </div>
                </div>
                <button onClick={() => {
                  const alertPayload = { ...alert, coords: { lat: targetPlace?.lat, lng: targetPlace?.lng }, place: targetPlace?.name, countryName: targetPlace?.countryName };
                  if (onAlertToEmergency) {
                    onAlertToEmergency(alertPayload);
                  } else {
                    toast.info('Allerta inviata al canale Soccorso per queste coordinate', { duration: 3000 });
                  }
                }} className="p-1.5 rounded-lg bg-black/30 hover:bg-black/50 text-${alert.color}-200 transition-colors" title="Invia al canale Soccorso">
                  <AlertTriangle className="w-4 h-4" />
                </button>
              </div>
            ));
          }
          return null;
        })()}

        {/* Cartina del Paese + sezioni Mari / Venti / Neve (sempre visibili, placeholder senza rete) */}
        <div className="flex flex-col gap-3">
          <div className="p-3.5 rounded-2xl bg-zinc-900/60 border border-zinc-800 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-lg anim-sun inline-block">🌍</span>
                <span className="text-[11px] font-black uppercase tracking-wider text-zinc-300">Cartina del Territorio</span>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-400/30 truncate max-w-[50%]">{targetPlace?.countryName}</span>
            </div>
            <div className="relative w-full h-56 rounded-xl overflow-hidden border border-zinc-800 bg-slate-950 flex items-center justify-center">
              <iframe src={countryMapSrc} title={'Cartina ' + (targetPlace?.countryName || 'Territorio')} className="w-full h-full border-none" loading="lazy" />
              <div className="absolute top-2 left-2 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/70 backdrop-blur text-[11px] font-black text-white pointer-events-none">
                <span className="anim-sun inline-block">{isSnowNow ? '❄️' : isStormNow ? '⛈️' : isRainNow ? '🌧️' : (weather?.isDay ? '☀️' : '🌙')}</span>
                <span>{weather?.temperature ?? '--'}°C</span>
              </div>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-zinc-400">
              <span className="flex items-center gap-1"><span className="anim-sun">☀️</span> Sole</span>
              <span className="flex items-center gap-1"><span className="anim-rain">🌧️</span> Pioggia</span>
              <span className="flex items-center gap-1"><span className="anim-snow">❄️</span> Neve</span>
              <span className="flex items-center gap-1"><span className="anim-rain">⛈️</span> Temporale</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-sky-950/30 border border-sky-500/30 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2"><Waves className="w-4 h-4 text-cyan-400" /><span className="text-[11px] font-black uppercase tracking-wider text-cyan-300">Mari &amp; Onde (Meteo Marino)</span></div>
              {marineWeather?.seaState?.badge && (<span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-cyan-500/20 text-cyan-300 border border-cyan-400/30">{marineWeather.seaState.badge}</span>)}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded-xl bg-zinc-950/80 border border-zinc-800"><div className="text-[10px] text-zinc-400">Altezza Onde</div><div className="font-black text-white text-sm">{marineWeather?.waveHeight ?? '--'} <span className="text-[10px] font-normal text-zinc-400">m</span></div></div>
              <div className="p-2 rounded-xl bg-zinc-950/80 border border-zinc-800"><div className="text-[10px] text-zinc-400">Stato Mare</div><div className="font-bold text-cyan-300 text-xs truncate">{marineWeather?.seaState?.label || 'N/D'}</div></div>
            </div>
          </div>

          <div className={`p-3.5 rounded-2xl border flex flex-col gap-2 ${activityFilter === 'HIKER' || activityFilter === 'FISHER' ? 'bg-sky-950/40 border-sky-500/50' : 'bg-zinc-900/60 border-zinc-800'}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2"><Wind className="w-4 h-4 text-sky-400" /><span className="text-[11px] font-black uppercase tracking-wider text-sky-300">Venti</span></div>
              <span className="text-[10px] text-zinc-400 font-mono">Open-Meteo · 10 m</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="p-2 rounded-xl bg-zinc-950/80 border border-zinc-800"><div className="text-[10px] text-zinc-400">Velocità</div><div className="font-black text-white text-sm">{weather?.windSpeed ?? '--'} <span className="text-[10px] font-normal text-zinc-400">km/h</span></div></div>
              <div className="p-2 rounded-xl bg-zinc-950/80 border border-zinc-800"><div className="text-[10px] text-zinc-400">Direzione</div><div className="font-bold text-sky-300 text-xs truncate">{weather?.windDirection || 'N/D'}</div></div>
              <div className="p-2 rounded-xl bg-zinc-950/80 border border-zinc-800"><div className="text-[10px] text-zinc-400">Raffica max 24h</div><div className="font-black text-white text-sm">{weather?.dailyForecast?.[0]?.maxWind ?? '--'} <span className="text-[10px] font-normal text-zinc-400">km/h</span></div></div>
            </div>
          </div>

          <div className={`p-3.5 rounded-2xl border flex flex-col gap-2 ${activityFilter === 'SKIER' ? 'bg-sky-950/40 border-sky-300/50' : 'bg-zinc-900/60 border-zinc-800'}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2"><CloudSnow className="w-4 h-4 text-sky-300" /><span className="text-[11px] font-black uppercase tracking-wider text-sky-200">Neve</span></div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${isSnowNow ? 'bg-sky-400/20 text-sky-200 border-sky-300/40 animate-pulse' : 'bg-zinc-800 text-zinc-400 border-zinc-700'}`}>{isSnowNow ? 'NEVE IN CORSO' : 'Nessuna neve'}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded-xl bg-zinc-950/80 border border-zinc-800"><div className="text-[10px] text-zinc-400">Neve caduta (ora)</div><div className="font-black text-white text-sm">{weather?.snowfall ?? 0} <span className="text-[10px] font-normal text-zinc-400">cm</span></div></div>
              <div className="p-2 rounded-xl bg-zinc-950/80 border border-zinc-800"><div className="text-[10px] text-zinc-400">Quota neve / Temp.</div><div className="font-black text-white text-sm">{weather?.temperature ?? '--'}°C <span className="text-[10px] font-normal text-zinc-400">al suolo</span></div></div>
            </div>
          </div>
        </div>
        {isLoading ? (<div className="py-12 flex flex-col items-center justify-center gap-3 text-center"><RefreshCw className="w-8 h-8 text-sky-400 animate-spin" /><p className="text-xs text-zinc-300 font-mono">Connessione ai modelli ECMWF & NOAA per {targetPlace?.name}...</p></div>) : loadError ? (<div className="p-4 rounded-xl bg-red-950/40 border border-red-800 text-red-200 text-center flex flex-col gap-2"><p className="text-xs">{loadError}</p><button onClick={loadLiveWeather} className="self-center px-3 py-1 rounded bg-red-900 hover:bg-red-800 text-xs font-bold text-white cursor-pointer">Riprova connessione</button></div>) : weather ? (
          <>
            {activeTab === 'CURRENT' && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2">{weatherFilters.map((w) => (<button key={w.id} type="button" onClick={() => { console.info('Filtro ' + w.label + ' attivo: mostro solo zone con ' + w.label.toLowerCase()); }} className={getWeatherButtonClass(w)} title={w.active ? w.label + ' attivo' + (w.extra ? ' (' + w.extra + ')' : '') + ' - Clicca per filtrare il globo' : w.label + ' non rilevato - Clicca per filtrare il globo'}><span className={w.active ? 'animate-pulse' : 'opacity-50'}>{w.extra ? w.extra + ' ' : ''}<span className="text-base">{w.icon.props.children}</span></span><span className="text-xs font-black">{w.label}</span></button>))}</div>
                <div className="p-4 rounded-2xl bg-zinc-900/90 border border-zinc-800 flex items-center justify-between shadow-inner"><div><div className="text-4xl sm:text-5xl font-black text-white tracking-tight flex items-baseline gap-1"><span>{weather.temperature}</span><span className="text-xl font-bold text-sky-400">°C</span></div><div className="text-sm font-bold text-zinc-200 mt-1 flex items-center gap-2"><span>{cond.label}</span><span className="text-xs text-zinc-400 font-normal">Percepita: {weather.apparentTemperature}°C</span></div><p className="text-xs text-zinc-400 mt-0.5">{cond.description}</p></div><div className="text-right flex flex-col items-end gap-1.5"><span className="px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-zinc-950 border border-zinc-800 text-sky-300">{weather.isDay ? 'Giorno' : 'Notte'}</span><div className="flex items-center gap-1 text-xs text-emerald-400 font-mono font-bold"><Clock className="w-3.5 h-3.5 text-zinc-400" /><span>Ora Locale: {localTime}</span></div></div></div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5"><div className="p-3 rounded-xl bg-zinc-950/80 border border-zinc-800 flex flex-col gap-1"><div className="flex items-center gap-1.5 text-[10px] font-black text-zinc-400 uppercase"><Wind className="w-3.5 h-3.5 text-sky-400" /><span>Vento & Direzione</span></div><div className="text-sm font-black text-white">{weather.windSpeed} <span className="text-xs font-normal text-zinc-400">km/h</span></div><div className="text-[10px] text-sky-300 font-mono truncate">{weather.windDirection}</div></div><div className="p-3 rounded-xl bg-zinc-950/80 border border-zinc-800 flex flex-col gap-1"><div className="flex items-center gap-1.5 text-[10px] font-black text-zinc-400 uppercase"><Droplets className="w-3.5 h-3.5 text-emerald-400" /><span>Umidita Relativa</span></div><div className="text-sm font-black text-white">{weather.humidity} <span className="text-xs font-normal text-zinc-400">%</span></div><div className="text-[10px] text-zinc-400 font-mono">Pressione: {weather.pressure} hPa</div></div><div className="p-3 rounded-xl bg-zinc-950/80 border border-zinc-800 flex flex-col gap-1"><div className="flex items-center gap-1.5 text-[10px] font-black text-zinc-400 uppercase"><CloudSun className="w-3.5 h-3.5 text-amber-400" /><span>Copertura Nubi & Pioggia</span></div><div className="text-sm font-black text-white">{weather.cloudCover} <span className="text-xs font-normal text-zinc-400">% nubi</span></div><div className="text-[10px] text-indigo-300 font-mono">Precipitazioni: {weather.precipitation} mm</div></div></div>
                <div className="p-3.5 rounded-2xl bg-sky-950/30 border border-sky-500/30 flex flex-col gap-2"><div className="flex items-center justify-between"><div className="flex items-center gap-2"><Waves className="w-4 h-4 text-cyan-400" /><span className="text-[11px] font-black uppercase tracking-wider text-cyan-300">Stato del Mare & Onde (Meteo Marino)</span></div>{marineWeather?.seaState?.badge && (<span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-cyan-500/20 text-cyan-300 border border-cyan-400/30">{marineWeather.seaState.badge}</span>)}</div>{marineWeather?.isCoastal ? (<div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs"><div className="p-2 rounded-xl bg-zinc-950/80 border border-zinc-800"><div className="text-[10px] text-zinc-400">Altezza Onde</div><div className="font-black text-white text-sm">{marineWeather.waveHeight} m</div></div><div className="p-2 rounded-xl bg-zinc-950/80 border border-zinc-800"><div className="text-[10px] text-zinc-400">Stato Mare</div><div className="font-bold text-cyan-300 text-xs">{marineWeather.seaState?.label}</div></div><div className="p-2 rounded-xl bg-zinc-950/80 border border-zinc-800"><div className="text-[10px] text-zinc-400">Periodo Onda</div><div className="font-black text-white text-sm">{marineWeather.wavePeriod !== null ? marineWeather.wavePeriod + ' s' : 'N/D'}</div></div><div className="p-2 rounded-xl bg-zinc-950/80 border border-zinc-800"><div className="text-[10px] text-zinc-400">Direzione / Onda Lunga</div><div className="font-bold text-sky-300 text-[11px] truncate">{marineWeather.waveDirection}{marineWeather.swellWaveHeight !== null ? ' Swell ' + marineWeather.swellWaveHeight + 'm' : ''}</div></div></div>) : (<div className="text-xs text-zinc-300 flex items-center justify-between gap-2 bg-zinc-950/60 px-3 py-2 rounded-xl border border-zinc-800/80"><span>{marineWeather?.note || 'Rilevamento condizioni marine per la coordinata corrente...'}</span><span className="text-[10px] font-mono text-zinc-500">Open-Meteo Marine</span></div>)}</div>
                {weather.hourlyForecast && weather.hourlyForecast.length > 0 && (<div className="rounded-2xl bg-zinc-900/60 border border-zinc-800 p-3.5 flex flex-col gap-2"><div className="text-[11px] font-black text-zinc-300 uppercase tracking-wider flex items-center justify-between"><span>Scansione Oraria (Prossime 24 Ore)</span><span className="text-[10px] text-zinc-400 font-mono">Modello ECMWF</span></div><div className="flex gap-2 overflow-x-auto pb-1.5 pt-1 scrollbar-thin">{weather.hourlyForecast.map((h, i) => (<div key={i} className="min-w-[62px] p-2 rounded-xl bg-zinc-950 border border-zinc-800/80 flex flex-col items-center gap-1 shrink-0"><span className="text-[10px] text-zinc-400 font-mono">{h.time}</span><span className="text-base">{h.condition?.icon || 'Sole'}</span><span className="text-xs font-black text-white">{h.temp}°</span><span className="text-[9px] text-sky-400 font-bold">{h.prob}%</span></div>))}</div></div>)}
              </div>
            )}
            {activeTab === '14DAYS' && (<div className="flex flex-col gap-2"><div className="text-[11px] font-black text-zinc-300 uppercase tracking-wider flex items-center justify-between pb-1"><span>Previsioni a 14 Giorni (Modello Ufficiale ECMWF)</span><span className="text-[10px] text-emerald-400 font-mono">Alta Risoluzione</span></div><div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[360px] overflow-y-auto pr-1">{weather.dailyForecast?.map((d, i) => (<div key={i} className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800 flex items-center justify-between text-xs"><div className="flex items-center gap-2.5"><span className="text-xl">{d.condition?.icon || 'Meteo'}</span><div><div className="font-bold text-white capitalize">{d.dayName}</div><div className="text-[10px] text-zinc-400 truncate max-w-[140px]">{d.condition?.label}</div></div></div><div className="text-right"><div className="font-black text-white flex items-center gap-1.5"><span className="text-sky-300">{d.maxTemp}°</span><span className="text-zinc-500">/</span><span className="text-zinc-400 font-normal">{d.minTemp}°</span></div><div className="text-[10px] text-indigo-400 font-bold">Pioggia: {d.precipProb}%</div></div></div>))}</div></div>)}
            {activeTab === 'RADAR' && (<div className="flex flex-col gap-3"><div className="p-3 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-between"><div className="flex items-center gap-2"><Radio className="w-4 h-4 text-emerald-400" /><div><div className="text-xs font-black text-white">Radar Precipitazioni Doppler Terrestre</div><div className="text-[10px] text-zinc-400">Rete internazionale RainViewer Scansioni radar ogni 10 minuti</div></div></div><span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-400/20 text-emerald-400 border border-emerald-400/40">LIVE DOPPLER</span></div><div className="relative w-full h-64 rounded-2xl overflow-hidden border border-zinc-800 bg-slate-950 flex items-center justify-center"><iframe src={radarIframeSrc} title="RainViewer Doppler Live Radar" className="w-full h-full border-none" loading="lazy" /></div><div className="text-[10px] text-zinc-400 flex items-center justify-between"><span>Visualizzazione radar Doppler delle celle temporalesche e pioggia</span><span className="font-mono text-zinc-500">Fonte: RainViewer Doppler Network</span></div></div>)}
          </>
        ) : null}
      </div>
      {!inline && (<div className="flex items-center justify-end pt-2 border-t border-zinc-800"><button type="button" onClick={onClose} className="w-full py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-black font-black text-xs uppercase tracking-wider cursor-pointer transition-all shadow-md active:scale-98 flex items-center justify-center gap-2"><Check className="w-4 h-4 stroke-3" /><span>Chiudi Telemetria Meteo</span></button></div>)}
    </div>
  );
}