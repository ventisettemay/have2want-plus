import type { CategoryPhotoItem } from '@/components/have2want/CategoryPhotoGrid';
import { getCategoryPhoto } from '@/lib/categoryPhotos';
import type { CountryEmergencyNumbers } from '@/lib/externalGatewayServices';

import soccorsoEmergenzaUnica from '@/assets/images/soccorso_emergenza_unica_1798653117784.jpg';
import soccorsoSanitario from '@/assets/images/soccorso_sanitario_ambulanza_1798653118196.jpg';
import soccorsoPolizia from '@/assets/images/soccorso_polizia_ordine_1798653118490.jpg';
import soccorsoVigiliFuoco from '@/assets/images/soccorso_vigili_fuoco_1798653119223.jpg';
import soccorsoAntiviolenza from '@/assets/images/soccorso_antiviolenza_ascolto_1798653117755.jpg';
import soccorsoVigiliUrbani from '@/assets/images/soccorso_vigili_urbani_1800000001.jpg';
import soccorsoForestale from '@/assets/images/soccorso_forestale_1800000002.jpg';
import soccorsoGuardiaCostiera from '@/assets/images/soccorso_guardia_costiera_1800000003.jpg';
import soccorsoAlpino from '@/assets/images/soccorso_alpino_1800000004.jpg';
import soccorsoGuardiaFinanza from '@/assets/images/soccorso_guardia_finanza_1800000005.jpg';
import soccorsoProtezioneCivile from '@/assets/images/soccorso_protezione_civile_1800000006.jpg';
import soccorsoCroceRossa from '@/assets/images/soccorso_croce_rossa_1800000007.jpg';

import km0Promo from '@/assets/images/km0_promo_basket_1798238317152.jpg';
import km0Ortaggi from '@/assets/images/km0_ortaggi_verdure_1798238317961.jpg';
import km0Frutta from '@/assets/images/km0_frutta_stagione_1798238316647.jpg';
import km0Carne from '@/assets/images/km0_carne_salumi_1798275236138.jpg';
import km0Pescato from '@/assets/images/km0_pescato_locale_1798238319245.jpg';
import km0Crostacei from '@/assets/images/km0_crostacei_molluschi_1798238319471.jpg';
import km0Formaggi from '@/assets/images/km0_formaggi_latticini_1798275236720.jpg';
import km0Allevamento from '@/assets/images/km0_allevamento_apicoltura_1798238319893.jpg';
import km0Olio from '@/assets/images/km0_olio_conserve_1798275236905.jpg';
import km0Pane from '@/assets/images/km0_pane_forno_1798275237970.jpg';

import mondoPromo from '@/assets/images/mondo_promo_box_1798276255705.jpg';
import mondoPasta from '@/assets/images/mondo_pasta_farine_1798276256730.jpg';
import mondoBiscotti from '@/assets/images/mondo_biscotti_dolci_1798276257341.jpg';
import mondoTeCaffe from '@/assets/images/mondo_te_caffe_spezie_1798276257199.jpg';
import mondoOliFormaggi from '@/assets/images/mondo_oli_formaggi_1798276255677.jpg';
import mondoConserve from '@/assets/images/mondo_conserve_salse_1798276257304.jpg';

import usatoTech from '@/assets/images/usato_tech_vintage_1798276945995.jpg';
import usatoCasa from '@/assets/images/usato_casa_arredo_1798276945411.jpg';
import usatoModa from '@/assets/images/usato_moda_accessori_1798276945904.jpg';
import nuovoTech from '@/assets/images/nuovo_tech_device_1798276945895.jpg';
import nuovoMobilita from '@/assets/images/nuovo_attrezzi_mobilita_1798276947989.jpg';

export interface SoccorsoCategoryItem extends CategoryPhotoItem {
  phone: string;
}

/**
 * Soccorso 112: un riquadro per ogni corpo o servizio di emergenza italiano.
 * Le foto 1800000001-1800000007 vengono da Wikimedia Commons con licenza libera:
 * Polizia Locale Alfa Romeo.jpg (MrBenjo, CC BY-SA 4.0), AB412 calata col verricello.jpg
 * (CC BY-SA 3.0), B Gregoretti (CP 920).jpg (Josephmeo, CC0), Soccorso Alpino.jpg
 * (Tiia Monto, CC BY-SA 3.0), Guardia di Finanza Boat.jpg (Gabriel Webber, CC BY 2.0),
 * Esercitazione Belice 2018 (Dipartimento Protezione Civile, CC BY 2.0),
 * Ambulanza CRI Chieti.JPG (Ambulances Wiki, CC BY-SA 4.0).
 */
export const SOCCORSO_CATEGORY_ITEMS: SoccorsoCategoryItem[] = [
  {
    id: 'emergenza_unica',
    label: 'Emergenza Unica',
    subtitle: 'Un solo numero per ogni urgenza',
    image: soccorsoEmergenzaUnica,
    badge: '112',
    phone: '112',
  },
  {
    id: 'sanitario',
    label: 'Sanitario',
    subtitle: 'Ambulanza e urgenze mediche',
    image: soccorsoSanitario,
    badge: '118',
    phone: '118',
  },
  {
    id: 'croce_rossa',
    label: 'Croce Rossa',
    subtitle: 'Volontari e ambulanze sul territorio',
    image: soccorsoCroceRossa,
    badge: 'CRI',
    phone: '118',
  },
  {
    id: 'polizia',
    label: 'Polizia di Stato',
    subtitle: 'Ordine pubblico e sicurezza',
    image: soccorsoPolizia,
    badge: '113',
    phone: '113',
  },
  {
    id: 'vigili_urbani',
    label: 'Vigili Urbani',
    subtitle: 'Polizia Locale del tuo Comune',
    image: soccorsoVigiliUrbani,
    badge: 'PL',
    phone: '112',
  },
  {
    id: 'vigili_fuoco',
    label: 'Vigili del Fuoco',
    subtitle: 'Incendi e soccorso tecnico',
    image: soccorsoVigiliFuoco,
    badge: '115',
    phone: '115',
  },
  {
    id: 'forestale',
    label: 'Forestale',
    subtitle: 'Carabinieri forestali e incendi boschivi',
    image: soccorsoForestale,
    badge: '1515',
    phone: '1515',
  },
  {
    id: 'guardia_costiera',
    label: 'Guardia Costiera',
    subtitle: 'Soccorso in mare e demanio',
    image: soccorsoGuardiaCostiera,
    badge: '1530',
    phone: '1530',
  },
  {
    id: 'soccorso_alpino',
    label: 'Soccorso Alpino',
    subtitle: 'CNSAS · emergenze in montagna',
    image: soccorsoAlpino,
    badge: 'CNSAS',
    phone: '118',
  },
  {
    id: 'guardia_finanza',
    label: 'Guardia di Finanza',
    subtitle: 'Controlli, dogana e soccorso',
    image: soccorsoGuardiaFinanza,
    badge: '117',
    phone: '117',
  },
  {
    id: 'protezione_civile',
    label: 'Protezione Civile',
    subtitle: 'Calamità, alluvioni e terremoti',
    image: soccorsoProtezioneCivile,
    badge: 'PC',
    phone: '800840840',
  },
  {
    id: 'antiviolenza',
    label: 'Antiviolenza',
    subtitle: 'Ascolto e protezione, anonimo',
    image: soccorsoAntiviolenza,
    badge: '1522',
    phone: '1522',
  },
];

/**
 * Riquadri del Soccorso per lo Stato scelto.
 * Per l'Italia sono i dodici corpi con le foto reali; per gli altri Stati i dati
 * disponibili sono i cinque numeri ufficiali, quindi il riquadro mostra il numero
 * invece di una foto: non abbiamo immagini verificate dei loro mezzi.
 */
export function buildSoccorsoCategoryItems(services: CountryEmergencyNumbers): SoccorsoCategoryItem[] {
  if (services.countryCode === 'IT') return SOCCORSO_CATEGORY_ITEMS;

  const flag = services.flag;
  const items: SoccorsoCategoryItem[] = [
    {
      id: 'sanitario',
      label: 'Soccorso sanitario',
      subtitle: 'Ambulanza e pronto intervento medico',
      badge: flag,
      value: services.medicalEmergency,
      accent: '#22c55e',
      phone: services.medicalEmergency,
    },
    {
      id: 'polizia',
      label: 'Polizia',
      subtitle: 'Ordine pubblico, denunce e soccorso',
      badge: flag,
      value: services.police,
      accent: '#3b82f6',
      phone: services.police,
    },
    {
      id: 'pompieri',
      label: 'Vigili del fuoco',
      subtitle: 'Incendi, fughe di gas e soccorso tecnico',
      badge: flag,
      value: services.firefighters,
      accent: '#f97316',
      phone: services.firefighters,
    },
    {
      id: 'antiviolenza',
      label: 'Antiviolenza e ascolto',
      subtitle: 'Linea di aiuto, anche in anonimo',
      badge: flag,
      value: services.crisisOrWomenHelpline,
      accent: '#a855f7',
      phone: services.crisisOrWomenHelpline,
    },
  ];

  return items.filter((item) => Boolean(toDialablePhone(item.phone)));
}

/** Numero componibile: toglie spazi e trattini usati per leggibilità. */
export function toDialablePhone(phone: string): string {
  return String(phone || '').replace(/[^0-9+]/g, '');
}

/** Km 0: una scheda per tipologia di prodotto locale. */
export const KM0_CATEGORY_ITEMS: CategoryPhotoItem[] = [
  { id: 'OFFERTE_ZONA', label: 'Offerte di Zona', subtitle: 'Cesti misti dal territorio', image: km0Promo },
  { id: 'ORTOFRUTTA', label: 'Verdure e Ortaggi', subtitle: 'Raccolti freschi di stagione', image: km0Ortaggi },
  { id: 'FRUTTA', label: 'Frutta di Stagione', subtitle: 'Frutteti locali a maturazione piena', image: km0Frutta },
  { id: 'MACELLERIA', label: 'Carne e Salumi', subtitle: 'Allevamenti controllati e norcinerie', image: km0Carne },
  { id: 'PESCHERIA', label: 'Ittici e Frutti di Mare', subtitle: 'Pescato locale del giorno', image: km0Pescato },
  { id: 'CROSTACEI', label: 'Crostacei e Molluschi', subtitle: 'Vongole, cozze e gamberi', image: km0Crostacei },
  { id: 'CASEIFICIO', label: 'Formaggi e Latticini', subtitle: 'Cascine e caseifici del territorio', image: km0Formaggi },
  { id: 'MIELE_OLIO', label: 'Uova e Miele', subtitle: 'Alveari e piccoli allevamenti', image: km0Allevamento },
  { id: 'OLIO_CONSERVE', label: 'Olio e Conserve', subtitle: 'Spremitura a freddo e sott’olio', image: km0Olio },
  { id: 'PANE', label: 'Pane e Forno', subtitle: 'Lievito madre e farine a pietra', image: km0Pane },
];

/** Prodotti del Mondo: le tipologie del catalogo, foto locali dove esistono. */
export const MONDO_CATEGORY_ITEMS: CategoryPhotoItem[] = [
  { id: 'tecnologia', label: 'Tech', subtitle: 'Telefonia, audio e tablet', image: nuovoTech },
  { id: 'bricolage', label: 'Attrezzi', subtitle: 'Bricolage e officina', image: nuovoMobilita },
  { id: 'mobilita', label: 'Mobilità', subtitle: 'Bici e mezzi elettrici', image: getCategoryPhoto('veicoli_usati') },
  { id: 'motori', label: 'Motori', subtitle: 'Ricambi auto e moto', image: getCategoryPhoto('componenti_meccanici_ricambi') },
  { id: 'moda', label: 'Moda', subtitle: 'Abbigliamento e accessori', image: usatoModa },
  { id: 'casa', label: 'Casa', subtitle: 'Arredo e complementi', image: usatoCasa },
  { id: 'artigianato', label: 'Artigianato', subtitle: 'Mestieri e riparazioni', image: getCategoryPhoto('manodopera_mestieri_riparazioni') },
];

/** Categorie merceologiche della pagina Prodotti del Mondo (alimentari e cofanetti). */
export const MONDO_SPECIALITA_ITEMS: CategoryPhotoItem[] = [
  { id: 'PROMO', label: 'Offerte del Mondo', subtitle: 'Selezioni e cofanetti', image: mondoPromo, badge: 'PROMO' },
  { id: 'PASTA', label: 'Pasta e Farine', subtitle: 'Grani antichi e trafilatura', image: mondoPasta },
  { id: 'DOLCI', label: 'Biscotti e Dolci', subtitle: 'Cacao, forno e sciroppi', image: mondoBiscotti },
  { id: 'TE_CAFFE', label: 'Tè, Caffè e Spezie', subtitle: 'Infusi, tostature e aromi', image: mondoTeCaffe },
  { id: 'OLI_FORMAGGI', label: 'Oli e Formaggi', subtitle: 'Alpeggi e spremiture', image: mondoOliFormaggi },
  { id: 'CONSERVE', label: 'Conserve e Salse', subtitle: 'Vasi artigianali e fermentati', image: mondoConserve },
];

/** Marketplace: le sezioni interne, ognuna con la sua foto. */
export const MARKETPLACE_CATEGORY_ITEMS: CategoryPhotoItem[] = [
  { id: 'annunci', label: 'Annunci', subtitle: 'Vendo, scambio, cerco tra privati', image: usatoTech },
  { id: 'catalogo', label: 'Catalogo', subtitle: 'Negozi e attività della zona', image: usatoCasa },
  { id: 'baratto', label: 'Baratto', subtitle: 'Scambio diretto senza denaro', image: nuovoMobilita },
  { id: 'comparatore', label: 'Comparatore', subtitle: 'Prezzi a confronto per settore', image: getCategoryPhoto('elettronica_informatica') },
  { id: 'lavoro', label: 'Lavoro', subtitle: 'Mestieri, ripetizioni e servizi', image: getCategoryPhoto('servizi_lavoro_buoni') },
];

/** Track & Trick: le sedici tipologie del collage, foto in public/track-trick. */
export const TRACKTRICK_CATEGORY_ITEMS: CategoryPhotoItem[] = [
  { id: 'attrezzi', label: 'Attrezzi & Ferramenta', subtitle: 'Utensili, officina e cantiere', image: '/track-trick/attrezzi.jpg' },
  { id: 'alimentari', label: 'Km 0 & Alimentari', subtitle: 'Filiera corta e botteghe', image: '/track-trick/alimentari.jpg' },
  { id: 'arredo', label: 'Arredo & Casa', subtitle: 'Mobili e complementi', image: '/track-trick/arredo.jpg' },
  { id: 'immobili', label: 'Immobili', subtitle: 'Case, terreni e locali', image: '/track-trick/immobili.jpg' },
  { id: 'auto', label: 'Auto & Moto', subtitle: 'Veicoli e ricambi', image: '/track-trick/auto.jpg' },
  { id: 'tech', label: 'Tech & Elettronica', subtitle: 'Informatica e telefonia', image: '/track-trick/tech.jpg' },
  { id: 'moda', label: 'Moda & Accessori', subtitle: 'Abbigliamento e calzature', image: '/track-trick/moda.jpg' },
  { id: 'libri', label: 'Libri & Cultura', subtitle: 'Testi, manuali e saggistica', image: '/track-trick/libri.jpg' },
  { id: 'servizi', label: 'Servizi', subtitle: 'Lavoro e prestazioni', image: '/track-trick/servizi.jpg' },
  { id: 'geometri', label: 'Geometri', subtitle: 'Catasto, pratiche e perizie', image: '/track-trick/geometri.jpg' },
  { id: 'avvocati', label: 'Avvocati', subtitle: 'Consulenza legale', image: '/track-trick/avvocati.jpg' },
  { id: 'salute', label: 'Salute', subtitle: 'Medici e benessere', image: '/track-trick/salute.jpg' },
  { id: 'animali', label: 'Animali', subtitle: 'Allevamenti e accessori', image: '/track-trick/animali.jpg' },
  { id: 'voli', label: 'Voli', subtitle: 'Tratte e biglietteria', image: '/track-trick/voli.jpg' },
  { id: 'assicurazioni', label: 'Assicurazioni', subtitle: 'Polizze e coperture', image: '/track-trick/assicurazioni.jpg' },
  { id: 'energia', label: 'Energia', subtitle: 'Luce, gas e impianti', image: '/track-trick/energia.jpg' },
];
