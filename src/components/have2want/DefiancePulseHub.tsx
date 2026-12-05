// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Music, Video, Megaphone, Sparkles, MapPin, Upload, Trash2, Zap, Heart, MessageCircle, Share2, UserPlus, Volume2, VolumeX, Play, Pause, Plus, Send } from 'lucide-react';
import { toast } from 'sonner';
import { resolveCreatorMediaSource, FREE_SERVICES_CONFIG } from '@/lib/freeServicesConfig';
import { PresetBar } from '@/components/ui/PresetBar';
import { ContentTemplate } from '@/config/creativePresets';
import { useRewardedAd } from '@/components/ads/AdBannerSlot';
import type { SponsoredBusiness } from '@/components/ads/AdBannerSlot';

export type CreatorFormat = 'MUSIC' | 'VIDEO' | 'PROMO';

export interface CreatorPromoItem {
  id: string;
  creatorName: string;
  format: CreatorFormat;
  title: string;
  mediaUrl: string;
  placement: 'BANNER' | 'PIN_VIDEO' | 'CREATOR_SPACE';
  pinCoords?: { lat: number; lng: number };
  createdAt: number;
  isAiGenerated?: boolean;
}

interface DefiancePulseHubProps {
  isOpen?: boolean;
  onClose?: () => void;
  onPublishPromo?: (item: CreatorPromoItem) => void;
  currentUser?: { id: string; name?: string } | null;
  sponsoredBusinesses?: SponsoredBusiness[];
  userCoords?: { lat: number; lng: number } | null;
  inline?: boolean;
  /** Apre l'editor VideoCreator (collegamento §1) */
  onCreateVideo?: () => void;
}

type PulseTab = 'FEED' | 'CREATE';
interface PulseComment { id: string; author: string; text: string }

const FORMAT_ICONS: Record<CreatorFormat, React.ComponentType<{ className?: string }>> = {
  MUSIC: Music,
  VIDEO: Video,
  PROMO: Megaphone,
};

const FORMAT_LABELS: Record<CreatorFormat, string> = {
  MUSIC: 'Musica',
  VIDEO: 'Video',
  PROMO: 'Autopubblicità / Promo',
};

const PLACEMENT_LABELS: Record<CreatorPromoItem['placement'], string> = {
  PIN_VIDEO: 'PIN che apre il video pubblicitario',
  BANNER: 'Banner promozionale interno',
  CREATOR_SPACE: 'Spazio creator nella pagina',
};

// Contenuti didattici dimostrativi generati via AI (Punto 5 — Defiance Pulse AI Creator)
const AI_DEMO_CONTENT: CreatorPromoItem[] = [
  { id: 'ai-demo-mestieri-001', creatorName: 'AI Studio — Have2Want', format: 'VIDEO', title: 'Mestieri antichi: fabbro e arte del ferro', mediaUrl: 'https://archive.org/details/ai-demo-mestieri-fabbro', placement: 'CREATOR_SPACE', createdAt: Date.now() - 86400000 * 3, isAiGenerated: true },
  { id: 'ai-demo-riparazioni-002', creatorName: 'AI Studio — Have2Want', format: 'VIDEO', title: 'Riparazioni domestiche: rubinetto che perde', mediaUrl: 'https://archive.org/details/ai-demo-riparazioni-rubinetto', placement: 'PIN_VIDEO', pinCoords: { lat: 44.3845, lng: 7.5427 }, createdAt: Date.now() - 86400000 * 2, isAiGenerated: true },
  { id: 'ai-demo-auto-003', creatorName: 'AI Studio — Have2Want', format: 'VIDEO', title: 'Automobili: cambio olio e filtro motore', mediaUrl: 'https://archive.org/details/ai-demo-auto-cambio-olio', placement: 'CREATOR_SPACE', createdAt: Date.now() - 86400000, isAiGenerated: true },
  { id: 'ai-demo-cucina-004', creatorName: 'AI Studio — Have2Want', format: 'VIDEO', title: 'Cucina: pasta fatta in casa, ricetta tradizionale', mediaUrl: 'https://archive.org/details/ai-demo-cucina-pasta', placement: 'PIN_VIDEO', pinCoords: { lat: 45.4642, lng: 9.1900 }, createdAt: Date.now() - 43200000, isAiGenerated: true },
  { id: 'ai-demo-giardinaggio-005', creatorName: 'AI Studio — Have2Want', format: 'VIDEO', title: 'Giardinaggio: orto in vaso su balcone', mediaUrl: 'https://archive.org/details/ai-demo-giardinaggio-balcone', placement: 'CREATOR_SPACE', createdAt: Date.now() - 21600000, isAiGenerated: true },
  { id: 'ai-demo-cultura-006', creatorName: 'AI Studio — Have2Want', format: 'MUSIC', title: 'Cultura: musica popolare tradizionale regionale', mediaUrl: 'https://archive.org/details/ai-demo-cultura-musica-popolare', placement: 'CREATOR_SPACE', createdAt: Date.now() - 10800000, isAiGenerated: true },
];

export const DefiancePulseHub: React.FC<DefiancePulseHubProps> = ({
  isOpen = true,
  onClose = () => {},
  onPublishPromo,
  currentUser,
  sponsoredBusinesses = [],
  userCoords = null,
  inline = false,
  onCreateVideo,
}) => {
  const { show: showRewardedAd, overlay: rewardedAdOverlay } = useRewardedAd({
    placement: 'defiance_pulse',
    sponsoredBusinesses,
    userCoords,
    proximityKm: 50,
  });

  const [tab, setTab] = useState<PulseTab>('FEED');
  const [selectedContentTemplate, setSelectedContentTemplate] = useState<ContentTemplate | null>(null);

  const [creatorName, setCreatorName] = useState(currentUser?.name || '');
  const [format, setFormat] = useState<CreatorFormat>('MUSIC');
  const [title, setTitle] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [placement, setPlacement] = useState<CreatorPromoItem['placement']>('PIN_VIDEO');
  const [lat, setLat] = useState('44.3845');
  const [lng, setLng] = useState('7.5427');
  const [items, setItems] = useState<CreatorPromoItem[]>(() => [...AI_DEMO_CONTENT]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // ── HUD auto-hide 3s (§4) ──
  const [hudVisible, setHudVisible] = useState(true);
  const hudTimerRef = useRef<number | null>(null);
  const activity = useCallback(() => {
    setHudVisible(true);
    if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
    hudTimerRef.current = window.setTimeout(() => setHudVisible(false), 3000);
  }, []);
  useEffect(() => {
    activity();
    return () => { if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current); };
  }, [activity, tab]);

  // ── §11 Puntino animato + banner a scomparsa ──
  const [dotOpen, setDotOpen] = useState(false);
  const dotTimerRef = useRef<number | null>(null);
  const openDot = () => {
    setDotOpen(true);
    if (dotTimerRef.current) window.clearTimeout(dotTimerRef.current);
    dotTimerRef.current = window.setTimeout(() => setDotOpen(false), 5000);
  };
  useEffect(() => () => { if (dotTimerRef.current) window.clearTimeout(dotTimerRef.current); }, []);
  const dotSponsor = sponsoredBusinesses?.[0] || null;

  // ── Stato player/social (§2/§3) ──
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [muted, setMuted] = useState(true);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [likeCount, setLikeCount] = useState<Record<string, number>>({});
  const [followed, setFollowed] = useState<Record<string, boolean>>({});
  const [comments, setComments] = useState<Record<string, PulseComment[]>>({});
  const [commentFor, setCommentFor] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');

  const feedItems = items;

  const togglePlay = (id: string) => {
    const v = videoRefs.current[id];
    if (!v) return;
    if (v.paused) { v.play().catch(() => {}); setPlayingId(id); }
    else { v.pause(); setPlayingId(null); }
    activity();
  };
  const toggleLike = (id: string) => {
    setLiked((p) => ({ ...p, [id]: !p[id] }));
    setLikeCount((p) => ({ ...p, [id]: (p[id] || 0) + (liked[id] ? -1 : 1) }));
    activity();
  };
  const toggleFollow = (name: string) => {
    setFollowed((p) => ({ ...p, [name]: !p[name] }));
    activity();
  };
  const shareItem = async (item: CreatorPromoItem) => {
    const url = item.mediaUrl;
    try {
      if (navigator.share) { await navigator.share({ title: item.title, url }); }
      else { await navigator.clipboard.writeText(url); toast.success('Link copiato negli appunti'); }
    } catch { /* annullato dall'utente */ }
    activity();
  };
  const addComment = (id: string) => {
    const text = commentDraft.trim();
    if (!text) return;
    setComments((p) => ({ ...p, [id]: [...(p[id] || []), { id: `c_${Date.now()}`, author: currentUser?.name || 'Tu', text }] }));
    setCommentDraft('');
    activity();
  };

  const applyContentTemplate = (tpl: ContentTemplate) => {
    if (tpl.defiance) {
      setTitle(tpl.defiance.title);
      setFormat(tpl.defiance.format);
      setPlacement(tpl.defiance.placement);
      if (tpl.defiance.placement === 'PIN_VIDEO') { setLat('44.3845'); setLng('7.5427'); }
      toast.success(`Template "${tpl.label}" applicato`, { description: tpl.description });
    }
    setSelectedContentTemplate(tpl);
  };

  // Pubblicazione autopromozione — 2 spot rewarded (invariata)
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedUrl = resolveCreatorMediaSource(mediaUrl, localFile);
    if (!creatorName?.trim() || !title?.trim() || !resolvedUrl) {
      toast.error('Compila nome creator, titolo e fornisci un media (URL o file locale)');
      return;
    }
    const rewarded1 = await showRewardedAd();
    if (!rewarded1) { toast.info('Pubblicazione annullata: primo spot non completato'); return; }
    const rewarded2 = await showRewardedAd();
    if (!rewarded2) { toast.info('Pubblicazione annullata: secondo spot non completato'); return; }

    setIsSubmitting(true);
    try {
      const newItem: CreatorPromoItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        creatorName: creatorName?.trim(),
        format,
        title: title?.trim(),
        mediaUrl: resolvedUrl,
        placement,
        pinCoords: placement === 'PIN_VIDEO' ? { lat: Number(lat) || 0, lng: Number(lng) || 0 } : undefined,
        createdAt: Date.now(),
      };
      setItems((prev) => [newItem, ...prev]);
      onPublishPromo?.(newItem);
      toast.success('Autopromozione pubblicata!', { description: `${FORMAT_LABELS[format]} "${title}" → ${PLACEMENT_LABELS[placement]}` });
      setTitle(''); setMediaUrl(''); setLocalFile(null);
      setTab('FEED');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    toast.info('Autopromozione rimossa');
  };

  const FormatIcon = FORMAT_ICONS[format];

  if (!isOpen) return null;

  return (
    <div className={inline ? 'relative w-full h-[82vh] bg-black text-white overflow-hidden' : 'fixed inset-0 z-50 bg-black text-white overflow-hidden'}>
      {/* ── §11 Puntino animato + banner a scomparsa (discreto, non full-page) ── */}
      <div className="absolute bottom-4 right-4 z-50">
        {!dotOpen ? (
          <button onClick={openDot} title="Promozioni" className="block w-4 h-4 rounded-full bg-rose-500 shadow-lg shadow-rose-500/50 animate-pulse cursor-pointer" />
        ) : (
          <div className="w-64 bg-black/90 backdrop-blur-md rounded-2xl p-3 space-y-2 transition-opacity duration-300 animate-in fade-in slide-in-from-bottom-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-rose-300">Promo</span>
              <button onClick={() => setDotOpen(false)} className="text-zinc-400 hover:text-white cursor-pointer"><X className="w-3.5 h-3.5" /></button>
            </div>
            {dotSponsor ? (
              <div className="space-y-1">
                <div className="text-sm font-black text-white truncate">{dotSponsor.name}</div>
                <div className="text-[10px] text-zinc-400 truncate">{dotSponsor.categoryLabel} · {dotSponsor.city}</div>
                {dotSponsor.adHeadline && <div className="text-[11px] text-rose-200 line-clamp-2">"{dotSponsor.adHeadline}"</div>}
              </div>
            ) : (
              <div className="text-[11px] text-zinc-300">Promozioni interne HAVE2WANT — contenuti discreti, non invasivi.</div>
            )}
          </div>
        )}
      </div>

      {/* ── HUD superiore: tab + Crea Video (auto-hide 3s) ── */}
      <div className={`absolute top-0 left-0 right-0 z-40 px-3 py-2 flex items-center justify-between gap-2 bg-gradient-to-b from-black/80 to-transparent transition-opacity duration-300 ${hudVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onTouchStart={activity} onMouseEnter={activity}>
        <div className="flex items-center gap-2">
          <button onClick={() => setTab('FEED')} className={`px-3 py-1.5 rounded-full text-xs font-black transition-colors cursor-pointer ${tab === 'FEED' ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'}`}>Feed</button>
          <button onClick={() => setTab('CREATE')} className={`px-3 py-1.5 rounded-full text-xs font-black transition-colors cursor-pointer ${tab === 'CREATE' ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'}`}>Crea</button>
        </div>
        <div className="flex items-center gap-2">
          {onCreateVideo && (
            <button onClick={onCreateVideo} className="px-3 py-1.5 rounded-full text-xs font-black bg-rose-500 text-white hover:bg-rose-600 transition-colors cursor-pointer flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5" /> Crea Video
            </button>
          )}
          {!inline && (
            <button onClick={onClose} title="Chiudi" className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"><X className="w-4 h-4" /></button>
          )}
        </div>
      </div>

      {/* ── FEED VIDEO VERTICALE FULL-BLEED ── */}
      {tab === 'FEED' && (
        <div className="w-full h-full overflow-y-scroll no-scrollbar" style={{ scrollSnapType: 'y mandatory' }} onTouchMove={activity} onClick={activity}>
          {feedItems.map((item) => {
            const ItemFormatIcon = FORMAT_ICONS[item.format];
            const isLiked = !!liked[item.id];
            return (
              <div key={item.id} className="relative w-full h-full flex-shrink-0 snap-center overflow-hidden" style={{ minHeight: '100%' }}>
                <video
                  ref={(el) => { videoRefs.current[item.id] = el; }}
                  src={item.mediaUrl}
                  className="absolute inset-0 w-full h-full object-cover"
                  muted={muted}
                  loop
                  playsInline
                  preload="metadata"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40" />

                {/* Tap area play/pause */}
                <button className="absolute inset-0 w-full h-full cursor-pointer" onClick={() => togglePlay(item.id)} aria-label="Play/Pausa">
                  {playingId === item.id && (
                    <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-0 hover:opacity-100 transition-opacity">
                      <Pause className="w-12 h-12 text-white/80" />
                    </span>
                  )}
                </button>

                {/* HUD azioni social (auto-hide) */}
                <div className={`absolute right-3 bottom-24 z-30 flex flex-col items-center gap-4 transition-opacity duration-300 ${hudVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
                  <button onClick={() => toggleLike(item.id)} className="flex flex-col items-center cursor-pointer">
                    <Heart className={`w-7 h-7 ${isLiked ? 'text-rose-500 fill-rose-500' : 'text-white'}`} />
                    <span className="text-[10px] font-mono text-white">{likeCount[item.id] || 0}</span>
                  </button>
                  <button onClick={() => { setCommentFor(commentFor === item.id ? null : item.id); activity(); }} className="flex flex-col items-center cursor-pointer">
                    <MessageCircle className="w-7 h-7 text-white" />
                    <span className="text-[10px] font-mono text-white">{(comments[item.id] || []).length}</span>
                  </button>
                  <button onClick={() => shareItem(item)} className="cursor-pointer"><Share2 className="w-7 h-7 text-white" /></button>
                  <button onClick={() => toggleFollow(item.creatorName)} className="cursor-pointer">
                    <UserPlus className={`w-7 h-7 ${followed[item.creatorName] ? 'text-emerald-400' : 'text-white'}`} />
                  </button>
                  <button onClick={() => { setMuted((m) => !m); activity(); }} className="cursor-pointer">
                    {muted ? <VolumeX className="w-6 h-6 text-white" /> : <Volume2 className="w-6 h-6 text-white" />}
                  </button>
                </div>

                {/* Caption creator */}
                <div className={`absolute left-3 right-16 bottom-6 z-20 transition-opacity duration-300 ${hudVisible ? 'opacity-100' : 'opacity-0'}`}>
                  <div className="flex items-center gap-2 mb-1">
                    <ItemFormatIcon className="w-4 h-4 text-rose-400" />
                    <span className="text-sm font-black text-white truncate">{item.creatorName}</span>
                    {followed[item.creatorName] && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">Seguito</span>}
                  </div>
                  <div className="text-white text-sm line-clamp-2">{item.title}</div>
                </div>

                {/* Pannello commenti rapido */}
                {commentFor === item.id && (
                  <div className="absolute left-0 right-0 bottom-0 z-40 bg-black/90 backdrop-blur-md p-3 space-y-2 animate-in fade-in slide-in-from-bottom-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-white">Commenti</span>
                      <button onClick={() => setCommentFor(null)} className="text-zinc-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
                    </div>
                    <div className="max-h-40 overflow-y-auto space-y-1.5">
                      {(comments[item.id] || []).length === 0 && <div className="text-[11px] text-zinc-500">Nessun commento. Aggiungi il primo.</div>}
                      {(comments[item.id] || []).map((c) => (
                        <div key={c.id} className="text-[11px] text-zinc-200"><span className="font-black text-white">{c.author}:</span> {c.text}</div>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input value={commentDraft} onChange={(e) => setCommentDraft(e.target.value)} placeholder="Scrivi un commento..." className="flex-1 px-3 py-1.5 rounded-full bg-white/10 text-white text-xs placeholder-zinc-500 focus:outline-none" />
                      <button onClick={() => addComment(item.id)} className="p-1.5 rounded-full bg-rose-500 text-white cursor-pointer"><Send className="w-4 h-4" /></button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ── TAB CREAZIONE (logica/preset invariati, senza cornicette annidate) ── */}
      {tab === 'CREATE' && (
        <div className="w-full h-full overflow-y-auto p-4 space-y-3 bg-black">
          <PresetBar
            category="creative"
            activeId={selectedContentTemplate?.id || null}
            onSelect={() => {}}
            onSelectContentTemplate={applyContentTemplate}
            showContentTemplates={true}
            contentTagFilter="defiance"
            title="Template Creator (Testo/Prompt)"
          />

          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1.5">
              <label className="font-bold text-white uppercase tracking-wider text-[11px]">Nome Creator / Artista</label>
              <input type="text" placeholder={currentUser?.name ? `Es. ${currentUser.name}` : 'Es. Marco Rossi'} value={creatorName} onChange={(e) => setCreatorName(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500" required />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="font-bold text-white uppercase tracking-wider text-[11px]">Formato</label>
                <select value={format} onChange={(e) => setFormat(e.target.value as CreatorFormat)} className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 text-white cursor-pointer focus:outline-none focus:border-rose-500">
                  <option value="MUSIC">🎵 Musica</option>
                  <option value="VIDEO">🎬 Video</option>
                  <option value="PROMO">📢 Autopubblicità / Promo</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="font-bold text-white uppercase tracking-wider text-[11px]">Posizionamento</label>
                <select value={placement} onChange={(e) => setPlacement(e.target.value as CreatorPromoItem['placement'])} className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 text-white cursor-pointer focus:outline-none focus:border-rose-500">
                  <option value="PIN_VIDEO">📍 PIN Video (apre player)</option>
                  <option value="BANNER">🎬 Banner interno</option>
                  <option value="CREATOR_SPACE">👤 Spazio creator</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="font-bold text-white uppercase tracking-wider text-[11px]">Titolo</label>
                <input type="text" placeholder="Titolo brano, video o promo" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500" required />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center gap-2"><FormatIcon className="w-4 h-4 text-rose-400" /> Media (URL o File Locale)</label>
              <input type="url" placeholder="URL video/audio (YouTube, Vimeo, Internet Archive, link diretto...) — Opzionale se carichi file" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500" />
              <div className="flex items-center gap-2">
                <label className="px-3.5 py-2 rounded-xl bg-zinc-900 text-white text-xs font-medium cursor-pointer flex items-center gap-2 hover:bg-zinc-800 transition-colors">
                  <Upload className="w-4 h-4" />
                  <span>Carica File Locale (Audio/Video)</span>
                  <input type="file" accept="audio/*,video/*" onChange={(e) => setLocalFile(e.target.files?.[0] ?? null)} className="sr-only" />
                </label>
                {localFile && <span className="text-xs text-emerald-400 flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" />{localFile.name} ({(localFile.size / 1024 / 1024).toFixed(2)} MB)</span>}
              </div>
              <p className="text-[10px] text-zinc-500">File locale → {FREE_SERVICES_CONFIG.allowLocalObjectUrl ? 'ObjectURL locale (zero costi, sessione corrente)' : 'Disabilitato'}. Host fallback: {FREE_SERVICES_CONFIG.creatorFallbackHosts.join(', ')}.</p>
            </div>

            {placement === 'PIN_VIDEO' && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-amber-400" /> Latitudine PIN</label>
                  <input type="text" placeholder="Es. 44.3845" value={lat} onChange={(e) => setLat(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500" />
                </div>
                <div className="space-y-1.5">
                  <label className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-amber-400" /> Longitudine PIN</label>
                  <input type="text" placeholder="Es. 7.5427" value={lng} onChange={(e) => setLng(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500" />
                </div>
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-3">
              <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-900 text-zinc-300 text-xs font-bold cursor-pointer transition-colors">Chiudi</button>
              <button type="submit" disabled={isSubmitting} className="px-5 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-purple-500 hover:from-rose-400 hover:to-purple-400 text-white text-xs font-black flex items-center gap-2 cursor-pointer active:scale-95 transition-colors shadow-sm disabled:opacity-50">
                <Sparkles className="w-4 h-4" /> {isSubmitting ? 'Pubblicazione...' : 'Pubblica Autopromozione'}
              </button>
            </div>
          </form>

            {/* Contenuti AI demo (solo lista, nessuna cornice annidata) */}
            {AI_DEMO_CONTENT.length > 0 && (
              <div className="pt-2 space-y-2">
                <h3 className="text-xs font-black text-rose-300 uppercase tracking-wider flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" /> Contenuti Didattici AI (Dimostrativi)</h3>
                {AI_DEMO_CONTENT.map((item) => {
                  const ItemFormatIcon = FORMAT_ICONS[item.format];
                  return (
                    <div key={item.id} className="flex items-center gap-3 py-2">
                      <div className="w-9 h-9 rounded-xl bg-rose-500/15 flex items-center justify-center shrink-0"><ItemFormatIcon className="w-4 h-4 text-rose-300" /></div>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-white truncate">{item.title}</div>
                        <div className="text-[10px] text-zinc-500 truncate">{item.creatorName} · {item.pinCoords ? `PIN: ${item.pinCoords.lat.toFixed(4)}, ${item.pinCoords.lng.toFixed(4)}` : 'Nessun PIN'}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Autopromozioni create in sessione */}
            {items.filter((i) => !i.isAiGenerated).length > 0 && (
              <div className="pt-2 space-y-2">
                <h3 className="text-xs font-black text-rose-300 uppercase tracking-wider flex items-center gap-1.5"><Upload className="w-3.5 h-3.5" /> Autopromozioni Creator (Upload Manuale)</h3>
                {items.filter((i) => !i.isAiGenerated).map((item) => {
                  const ItemFormatIcon = FORMAT_ICONS[item.format];
                  return (
                    <div key={item.id} className="flex items-center gap-3 py-2">
                      <div className="w-9 h-9 rounded-xl bg-rose-500/15 flex items-center justify-center shrink-0"><ItemFormatIcon className="w-4 h-4 text-rose-300" /></div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-black text-white truncate">{item.title}</div>
                        <div className="text-[10px] text-zinc-500 truncate">{item.creatorName} · {PLACEMENT_LABELS[item.placement]}</div>
                      </div>
                      <button onClick={() => handleDeleteItem(item.id)} className="p-1.5 rounded-lg bg-zinc-800 hover:bg-red-950/60 text-zinc-400 hover:text-red-400 cursor-pointer shrink-0 transition-colors" title="Rimuovi"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  );
                })}
              </div>
            )}

          <div className="text-[10px] text-zinc-400">
            <strong className="text-zinc-300">Servizi gratuiti:</strong> STUN Google + TURN OpenRelay per WebRTC. File locali via ObjectURL. Host fallback: Internet Archive. Nessun server/costo — client-side.
          </div>
        </div>
      )}

      {rewardedAdOverlay}
    </div>
  );
};

export default DefiancePulseHub;
export { AI_DEMO_CONTENT };