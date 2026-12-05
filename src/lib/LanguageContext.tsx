import { vaultGet, vaultSet, vaultRemove } from '@/lib/vaultStorage';
// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
/**
 * LanguageContext — Lingua globale geo-adattiva + scelta utente.
 *
 * Priorità assoluta:
 *   1. Scelta manuale salvata in localStorage 'h2w_user_lang' (se != 'auto')
 *   2. Lingua rilevata da Pi Browser / dispositivo (navigator.language)
 *   3. Lingua dedotta dall'area GEO / Paese selezionato
 *   4. Fallback: italiano
 *
 * I nomi originali H2W 1.1 (Defiance Pulse, ActionFlow, Creator, CREATOR_ADS,
 * KM0, Marketplace) restano invariati in tutte le lingue.
 */
import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';

export type LangCode = 'it' | 'en' | 'es' | 'fr' | 'de' | 'pt' | 'zh' | 'ja' | 'hi' | 'ar' | 'ru';

export const SUPPORTED_LANGUAGES: Array<{ code: LangCode; label: string; flag: string }> = [
  { code: 'it', label: 'Italiano', flag: '🇮🇹' },
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'es', label: 'Español', flag: '🇪🇸' },
  { code: 'fr', label: 'Français', flag: '🇫🇷' },
  { code: 'de', label: 'Deutsch', flag: '🇩🇪' },
  { code: 'pt', label: 'Português', flag: '🇵🇹' },
  { code: 'zh', label: '中文', flag: '🇨🇳' },
  { code: 'ja', label: '日本語', flag: '🇯🇵' },
  { code: 'hi', label: 'हिन्दी', flag: '🇮🇳' },
  { code: 'ar', label: 'العربية', flag: '🇸🇦' },
  { code: 'ru', label: 'Русский', flag: '🇷🇺' },
];

const UI_LANG_PREF_NAME = 'h2w_user_lang';

// Mappa Paese -> lingua principale (per deduzione GEO)
const COUNTRY_TO_LANG: Record<string, LangCode> = {
  IT: 'it', SM: 'it', VA: 'it', CH: 'de',
  US: 'en', GB: 'en', AU: 'en', CA: 'en', IE: 'en', NZ: 'en', ZA: 'en',
  ES: 'es', MX: 'es', AR: 'es', CO: 'es', CL: 'es', PE: 'es', VE: 'es',
  FR: 'fr', BE: 'fr', LU: 'fr', MC: 'fr',
  DE: 'de', AT: 'de',
  PT: 'pt', BR: 'pt', AO: 'pt', MZ: 'pt',
  CN: 'zh', TW: 'zh', HK: 'zh', SG: 'zh',
  JP: 'ja',
  IN: 'hi',
  SA: 'ar', AE: 'ar', EG: 'ar', MA: 'ar', DZ: 'ar', TN: 'ar', JO: 'ar', IQ: 'ar',
  RU: 'ru', BY: 'ru',
};

// Normalizza un codice lingua grezzo in un LangCode supportato
function normalizeLang(raw?: string | null): LangCode | null {
  if (!raw) return null;
  const lower = String(raw).toLowerCase();
  const base = lower.split('-')[0].split('_')[0];
  const map: Record<string, LangCode> = {
    it: 'it', en: 'en', es: 'es', fr: 'fr', de: 'de', pt: 'pt',
    zh: 'zh', ja: 'ja', hi: 'hi', ar: 'ar', ru: 'ru',
  };
  return map[base] || null;
}

// Rileva lingua da Pi Browser / dispositivo
function detectDeviceLang(): LangCode | null {
  try {
    if (typeof navigator !== 'undefined') {
      const navLang = normalizeLang(navigator.language || (navigator as any).languages?.[0]);
      if (navLang) return navLang;
    }
  } catch (e) {
    // ignore
  }
  return null;
}

// Rileva lingua dall'area GEO / Paese
export function detectLangFromCountry(countryCode?: string | null): LangCode | null {
  if (!countryCode) return null;
  return COUNTRY_TO_LANG[String(countryCode).toUpperCase()] || null;
}

// Tipo del dizionario: chiavi -> { lingua: traduzione }
type Dict = Record<string, Partial<Record<LangCode, string>>>;

const DICT: Dict = {
  // --- Navigazione / menu ---
  'nav.home': { it: 'Globo / Home', en: 'Globe / Home', es: 'Globo / Inicio', fr: 'Globe / Accueil', de: 'Globus / Start', pt: 'Globo / Início', zh: '地球 / 首页', ja: '地球 / ホーム', hi: 'ग्लोब / होम', ar: 'الكرة الأرضية / الرئيسية', ru: 'Глобус / Главная' },
  'nav.back': { it: 'Indietro', en: 'Back', es: 'Atrás', fr: 'Retour', de: 'Zurück', pt: 'Voltar', zh: '返回', ja: '戻る', hi: 'वापस', ar: 'رجوع', ru: 'Назад' },
  'nav.map': { it: 'Mappa', en: 'Map', es: 'Mapa', fr: 'Carte', de: 'Karte', pt: 'Mapa', zh: '地图', ja: '地図', hi: 'नक्शा', ar: 'خريطة', ru: 'Карта' },
  'nav.weather': { it: 'Meteo', en: 'Weather', es: 'Tiempo', fr: 'Météo', de: 'Wetter', pt: 'Tempo', zh: '天气', ja: '天気', hi: 'मौसम', ar: 'الطقس', ru: 'Погода' },
  'nav.publish': { it: 'Pubblica', en: 'Publish', es: 'Publicar', fr: 'Publier', de: 'Veröffentlichen', pt: 'Publicar', zh: '发布', ja: '公開', hi: 'प्रकाशित करें', ar: 'نشر', ru: 'Опубликовать' },
  'nav.theme_light': { it: 'Chiaro', en: 'Light', es: 'Claro', fr: 'Clair', de: 'Hell', pt: 'Claro', zh: '浅色', ja: 'ライト', hi: 'हल्का', ar: 'فاتح', ru: 'Светлая' },
  'nav.theme_dark': { it: 'Scuro', en: 'Dark', es: 'Oscuro', fr: 'Sombre', de: 'Dunkel', pt: 'Escuro', zh: '深色', ja: 'ダーク', hi: 'गहरा', ar: 'داكن', ru: 'Тёмная' },
  'nav.language': { it: 'Lingua', en: 'Language', es: 'Idioma', fr: 'Langue', de: 'Sprache', pt: 'Idioma', zh: '语言', ja: '言語', hi: 'भाषा', ar: 'اللغة', ru: 'Язык' },
  'nav.lang_auto': { it: 'Auto — Posizione / Pi Browser', en: 'Auto — Location / Pi Browser', es: 'Auto — Ubicación / Pi Browser', fr: 'Auto — Position / Pi Browser', de: 'Auto — Standort / Pi Browser', pt: 'Auto — Localização / Pi Browser', zh: '自动 — 位置 / Pi 浏览器', ja: '自動 — 位置 / Pi Browser', hi: 'स्वतः — स्थान / Pi Browser', ar: 'تلقائي — الموقع / Pi Browser', ru: 'Авто — Местоположение / Pi Browser' },

  // --- Prezzi pubblicitari (listino per posizione negozio) ---
  'price.title': { it: 'Prezzo per zona', en: 'Price by area', es: 'Precio por zona', fr: 'Prix par zone', de: 'Preis nach Zone', pt: 'Prezzo por área', zh: '按区域定价', ja: 'エリア別価格', hi: 'क्षेत्र के अनुसार कीमत', ar: 'السعر حسب المنطقة', ru: 'Цена по зоне' },
  'price.subtitle': { it: 'Il prezzo dipende dal Paese del tuo negozio. Paghi solo 7 giorni.', en: 'The price depends on your shop country. You pay for 7 days only.', es: 'El precio depende del país de tu tienda. Pagas solo 7 días.', fr: 'Le prix dépend du pays de votre boutique. Vous payez 7 jours seulement.', de: 'Der Preis hängt vom Land Ihres Ladens ab. Sie zahlen nur 7 Tage.', pt: 'O preço depende do país da sua loja. Paga apenas 7 dias.', zh: '价格取决于您店铺所在国家。仅需支付 7 天。', ja: '価格はお店の国によって異なります。7日分のみお支払い。', hi: 'कीमत आपकी दुकान के देश पर निर्भर करती है। केवल 7 दिन का भुगतान।', ar: 'يعتمد السعر على بلد متجرك. تدفع لمدة 7 أيام فقط.', ru: 'Цена зависит от страны вашего магазина. Оплата только за 7 дней.' },
  'price.tier1': { it: 'Zona standard', en: 'Standard area', es: 'Zona estándar', fr: 'Zone standard', de: 'Standardzone', pt: 'Área padrão', zh: '标准区域', ja: '標準エリア', hi: 'मानक क्षेत्र', ar: 'منطقة قياسية', ru: 'Стандартная зона' },
  'price.tier2': { it: 'Zona principale', en: 'Main area', es: 'Zona principal', fr: 'Zone principale', de: 'Hauptzone', pt: 'Área principal', zh: '主要区域', ja: '主要エリア', hi: 'मुख्य क्षेत्र', ar: 'منطقة رئيسية', ru: 'Основная зона' },
  'price.tier3': { it: 'Zona alta visibilità', en: 'High-visibility area', es: 'Zona de alta visibilidad', fr: 'Zone à haute visibilité', de: 'Zone mit hoher Sichtbarkeit', pt: 'Área de alta visibilidade', zh: '高可见度区域', ja: '高視認エリア', hi: 'उच्च दृश्यता क्षेत्र', ar: 'منطقة عالية الظهور', ru: 'Зона высокой видимости' },
  'price.merchant_discount': { it: 'Sconto commercianti Pi', en: 'Pi merchant discount', es: 'Descuento comerciantes Pi', fr: 'Remise marchands Pi', de: 'Pi-Händler-Rabatt', pt: 'Desconto comerciantes Pi', zh: 'Pi 商家折扣', ja: 'Pi加盟店割引', hi: 'Pi व्यापारी छूट', ar: 'خصم تجار Pi', ru: 'Скидка для продавцов Pi' },
  'price.pay_pi': { it: 'Paghi in Pi (π)', en: 'You pay in Pi (π)', es: 'Pagas en Pi (π)', fr: 'Vous payez en Pi (π)', de: 'Sie zahlen in Pi (π)', pt: 'Paga em Pi (π)', zh: '使用 Pi (π) 支付', ja: 'Pi (π) で支払う', hi: 'Pi (π)  में भुगतान', ar: 'تدفع بـ Pi (π)', ru: 'Оплата в Pi (π)' },
  'price.list_price': { it: 'Prezzo di listino', en: 'List price', es: 'Precio de lista', fr: 'Prix catalogue', de: 'Listenpreis', pt: 'Preço de tabela', zh: '标价', ja: '定価', hi: 'सूची मूल्य', ar: 'السعر المدرج', ru: 'Прайс-лист' },
  'price.your_price': { it: 'Il tuo prezzo', en: 'Your price', es: 'Tu precio', fr: 'Votre prix', de: 'Ihr Preis', pt: 'Seu preço', zh: '您的价格', ja: 'あなたの価格', hi: 'आपका मूल्य', ar: 'سعرك', ru: 'Ваша цена' },
  'price.7days': { it: '7 giorni', en: '7 days', es: '7 días', fr: '7 jours', de: '7 Tage', pt: '7 dias', zh: '7 天', ja: '7日間', hi: '7 दिन', ar: '7 أيام', ru: '7 дней' },

  // --- Vincolo area PIN + Anti-Frode ---
  'fraud.title': { it: 'Posizione del negozio', en: 'Shop location', es: 'Ubicación de la tienda', fr: 'Emplacement du magasin', de: 'Standort des Ladens', pt: 'Localização da loja', zh: '店铺位置', ja: '店舗の位置', hi: 'दुकान का स्थान', ar: 'موقع المتجر', ru: 'Местоположение магазина' },
  'fraud.pin_bound': { it: 'Il PIN resta legato all\'area che hai indicato.', en: 'The PIN stays tied to the area you entered.', es: 'El PIN queda vinculado al área que indicaste.', fr: 'Le PIN reste lié à la zone que vous avez indiquée.', de: 'Die PIN bleibt an den von Ihnen angegebenen Bereich gebunden.', pt: 'O PIN fica ligado à área que indicou.', zh: 'PIN 与您指定的区域绑定。', ja: 'PIN は指定したエリアに紐付けられます。', hi: 'PIN आपके बताए क्षेत्र से जुड़ा रहता है।', ar: 'يظل رمز PIN مرتبطًا بالمنطقة التي أدخلتها.', ru: 'PIN привязан к указанной вами зоне.' },
  'fraud.auto_standard': { it: 'Se la posizione manca o non è valida, applichiamo la tariffa standard piena.', en: 'If the location is missing or invalid, the full standard rate applies.', es: 'Si la ubicación falta o no es válida, se aplica la tarifa estándar completa.', fr: 'Si la position est manquante ou invalide, le tarif standard complet s\'applique.', de: 'Wenn der Standort fehlt oder ungültig ist, gilt der volle Standardtarif.', pt: 'Se a localização faltar ou for inválida, aplica-se a tarifa padrão completa.', zh: '如果位置缺失或无效，将适用完整标准费率。', ja: '位置がないか無効な場合、標準料金が適用されます。', hi: 'यदि स्थान गायब या अमान्य है, तो पूर्ण मानक दर लागू होती है।', ar: 'إذا كان الموقع مفقودًا أو غير صالح، تُطبق সরো الكامل القياسي.', ru: 'Если местоположение отсутствует или недействительно, применяется полный стандартный тариф.' },
  'fraud.verified': { it: 'Posizione verificata', en: 'Location verified', es: 'Ubicación verificada', fr: 'Position vérifiée', de: 'Standort verifiziert', pt: 'Localização verificada', zh: '位置已验证', ja: '位置を確認済み', hi: 'स्थान सत्यापित', ar: 'تم التحقق من الموقع', ru: 'Местоположение проверено' },
  'fraud.standard_applied': { it: 'Tariffa standard applicata (dati non validi)', en: 'Standard rate applied (invalid data)', es: 'Tarifa estándar aplicada (datos no válidos)', fr: 'Tarif standard appliqué (données invalides)', de: 'Standardtarif angewendet (ungültige Daten)', pt: 'Tarifa padrão aplicada (dados inválidos)', zh: '已适用标准费率（无效数据）', ja: '標準料金を適用（無効なデータ）', hi: 'मानक दर लागू (अमान्य डेटा)', ar: 'تم تطبيق السعر القياسي (بيانات غير صالحة)', ru: 'Применён стандартный тариф (недействительные данные)' },

  // --- Privacy (testi semplici) ---
  'privacy.title': { it: 'La tua privacy', en: 'Your privacy', es: 'Tu privacidad', fr: 'Votre confidentialité', de: 'Ihre Privatsphäre', pt: 'A sua privacidade', zh: '您的隐私', ja: 'プライバシー', hi: 'आपकी गोपनीयता', ar: 'خصوصيتك', ru: 'Ваша конфиденциальность' },
  'privacy.location_use': { it: 'Usiamo la posizione solo per tre cose: scegliere la lingua, mostrare il meteo e i contenuti vicini a te.', en: 'We use your location only for three things: choosing the language, showing the weather and nearby content.', es: 'Usamos tu ubicación solo para tres cosas: elegir el idioma, mostrar el tiempo y contenido cercano.', fr: 'Nous utilisons votre position uniquement pour trois choses : choisir la langue, afficher la météo et les contenus proches.', de: 'Wir nutzen Ihren Standort nur für drei Dinge: Sprache wählen, Wetter und nahegelegene Inhalte anzeigen.', pt: 'Usamos a localização apenas para três coisas: escolher o idioma, mostrar o tempo e conteúdos próximos.', zh: '我们仅将您的位置用于三件事：选择语言、显示天气和附近内容。', ja: '位置情報は3つのことだけに使用します：言語の選択、天気、近くのコンテンツの表示。', hi: 'हम आपकी लोकेशन का उपयोग केवल तीन चीज़ों के लिए करते हैं: भाषा चुनना, मौसम और पास की सामग्री दिखाना।', ar: 'نستخدم موقعك فقط لثلاثة أمور: اختيار اللغة، عرض الطقس والمحتوى القريب.', ru: 'Мы используем местоположение только для трёх вещей: выбор языка, погода и ближайший контент.' },
  'privacy.no_store': { it: 'Non salviamo la tua posizione sui nostri server.', en: 'We do not store your location on our servers.', es: 'No guardamos tu ubicación en nuestros servidores.', fr: 'Nous ne stockons pas votre position sur nos serveurs.', de: 'Wir speichern Ihren Standort nicht auf unseren Servern.', pt: 'Não guardamos a sua localização nos nossos servidores.', zh: '我们不会在服务器上存储您的位置。', ja: '位置情報をサーバーに保存しません。', hi: 'हम आपकी लोकेशन अपने सर्वर पर संग्रहीत नहीं करते।', ar: 'لا نخزن موقعك على خوادمنا.', ru: 'Мы не храним ваше местоположение на наших серверах.' },
};

// --- SUPPLY_COMPARE (Prodotti & Servizi / Fornitori & Filiere) ---
DICT['supply.title'] = { it: 'Prodotti, Servizi, Filiere e Fornitori a Confronto', en: 'Products, Services, Supply Chains and Suppliers Compared', es: 'Productos, Servicios, Cadenas y Proveedores en Comparación', fr: 'Produits, Services, Filières et Fournisseurs en Comparaison', de: 'Produkte, Dienstleistungen, Lieferketten und Lieferanten im Vergleich', pt: 'Produtos, Serviços, Cadeias e Fornecedores em Comparação', zh: '产品、服务、供应链与供应商对比', ja: '製品・サービス・サプライチェーン・供給者の比較', hi: 'उत्पाद, सेवाएँ, आपूर्ति श्रृंखलाएँ और आपूर्तिकर्ता तुलना', ar: 'المنتجات والخدمات وسلاسل التوريد والموردون للمقارنة', ru: 'Продукты, услуги, цепочки поставок и поставщики — сравнение' };
DICT['supply.subtitle'] = { it: 'Ricambi, Alimentari, Assicurazioni, Banche & Carte, Energia & Forniture dal Mondo', en: 'Parts, Food, Insurance, Banks & Cards, Energy & Supplies from Around the World', es: 'Repuestos, Alimentos, Seguros, Bancos y Tarjetas, Energía y Suministros del Mundo', fr: 'Pièces, Aliments, Assurances, Banques & Cartes, Énergie & Fournitures du Monde', de: 'Ersatzteile, Lebensmittel, Versicherungen, Banken & Karten, Energie & Vorräte aus aller Welt', pt: 'Peças, Alimentos, Seguros, Bancos & Cartões, Energia & Fornecimentos do Mundo', zh: '来自世界各地的零件、食品、保险、银行与卡、能源与供应', ja: '世界からの部品・食品・保険・銀行・カード・エネルギー・供給', hi: 'दुनिया भर से पुर्ज़े, खाद्य, बीमा, बैंक और कार्ड, ऊर्जा और आपूर्ति', ar: 'قطع الغيار والأغذية والتأمين والبنوك والبطاقات والطاقة والتوريدات من العالم', ru: 'Запчасти, продукты, страхование, банки и карты, энергия и поставки со всего мира' };
DICT['supply.search'] = { it: 'Cerca per Codice EAN / OEM / Servizio', en: 'Search by EAN / OEM / Service code', es: 'Buscar por Código EAN / OEM / Servicio', fr: 'Rechercher par Code EAN / OEM / Service', de: 'Suche nach EAN- / OEM- / Servicecode', pt: 'Pesquisar por Código EAN / OEM / Serviço', zh: '按 EAN / OEM / 服务代码搜索', ja: 'EAN / OEM / サービスコードで検索', hi: 'EAN / OEM / सेवा कोड से खोजें', ar: 'البحث برمز EAN / OEM / الخدمة', ru: 'Поиск по коду EAN / OEM / услуге' };
DICT['supply.identity'] = { it: 'Reale Identità a Confronto', en: 'Real Identity Compared', es: 'Identidad Real Comparada', fr: 'Identité Réelle Comparée', de: 'Reale Identität im Vergleich', pt: 'Identidade Real Comparada', zh: '真实身份对比', ja: '実際の身元比較', hi: 'वास्तविक पहचान तुलना', ar: 'الهوية الحقيقية للمقارنة', ru: 'Сравнение реальной идентичности' };
DICT['supply.request'] = { it: 'Richiedi Confronto Diretto', en: 'Request Direct Comparison', es: 'Solicitar Comparación Directa', fr: 'Demander une Comparaison Directe', de: 'Direkten Vergleich anfordern', pt: 'Solicitar Comparação Direta', zh: '请求直接对比', ja: '直接比較をリクエスト', hi: 'प्रत्यक्ष तुलना का अनुरोध करें', ar: 'طلب مقارنة مباشرة', ru: 'Запросить прямое сравнение' };
DICT['supply.pi_only'] = { it: 'Solo servizi conformi Pi Network', en: 'Pi Network compliant services only', es: 'Solo servicios conformes con Pi Network', fr: 'Services conformes Pi Network uniquement', de: 'Nur Pi-konforme Dienste', pt: 'Apenas serviços conformes Pi Network', zh: '仅限符合 Pi Network 的服务', ja: 'Pi Network準拠のサービスのみ', hi: 'केवल Pi Network अनुरूप सेवाएँ', ar: 'خدمات متوافقة مع Pi Network فقط', ru: 'Только услуги, совместимые с Pi Network' };
DICT['supply.no_results'] = { it: 'Nessun fornitore o prodotto trovato per questa ricerca.', en: 'No supplier or product found for this search.', es: 'No se encontraron proveedores ni productos para esta búsqueda.', fr: 'Aucun fournisseur ou produit trouvé pour cette recherche.', de: 'Kein Lieferant oder Produkt für diese Suche gefunden.', pt: 'Nenhum fornecedor ou produto encontrado para esta pesquisa.', zh: '未找到此搜索的供应商或产品。', ja: 'この検索に一致する供給者または製品が見つかりません。', hi: 'इस खोज के लिए कोई आपूर्तिकर्ता या उत्पाद नहीं मिला।', ar: 'لم يتم العثور على مورد أو منتج لهذا البحث.', ru: 'По этому запросу не найдено поставщиков или продуктов.' };
DICT['supply.origin'] = { it: 'Origine', en: 'Origin', es: 'Origen', fr: 'Origine', de: 'Herkunft', pt: 'Origem', zh: '原产地', ja: '原産地', hi: 'उत्पत्ति', ar: 'المنشأ', ru: 'Происхождение' };
DICT['supply.source'] = { it: 'Tipo Fornitore', en: 'Supplier type', es: 'Tipo de proveedor', fr: 'Type de fournisseur', de: 'Lieferantentyp', pt: 'Tipo de fornecedor', zh: '供应商类型', ja: '供給者タイプ', hi: 'आपूर्तिकर्ता प्रकार', ar: 'نوع المورد', ru: 'Тип поставщика' };
DICT['supply.code'] = { it: 'Codice Tecnico', en: 'Technical code', es: 'Código técnico', fr: 'Code technique', de: 'Technischer Code', pt: 'Código técnico', zh: '技术代码', ja: '技術コード', hi: 'तकनीकी कोड', ar: 'الرمز التقني', ru: 'Технический код' };

interface LanguageContextValue {
  lang: LangCode;
  /** 'auto' = rileva da posizione/Pi Browser; altrimenti lingua fissa scelta dall'utente */
  selection: LangCode | 'auto';
  setLang: (l: LangCode | 'auto') => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  detectedLang: LangCode;
  /** Aggiorna il Paese GEO usato per la deduzione automatica della lingua */
  setGeoCountry: (code?: string | null) => void;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({ children, countryCode }: { children: React.ReactNode; countryCode?: string | null }) {
  const [geoCountry, setGeoCountry] = useState<string | null>(countryCode || null);
  const [selection, setSelection] = useState<LangCode | 'auto'>(() => {
    try {
      const saved = vaultGet(UI_LANG_PREF_NAME);
      if (saved) {
        const norm = normalizeLang(saved);
        if (norm) return norm;
        if (saved === 'auto') return 'auto';
      }
    } catch (e) {
      // ignore
    }
    return 'auto';
  });

  // Sincronizza il Paese GEO se fornito come prop
  useEffect(() => {
    if (countryCode) setGeoCountry(countryCode);
  }, [countryCode]);

  // Lingua rilevata automaticamente (dispositivo/Pi Browser -> GEO -> fallback it)
  const detectedLang: LangCode = useMemo(() => {
    const device = detectDeviceLang();
    if (device) return device;
    const geo = detectLangFromCountry(geoCountry);
    if (geo) return geo;
    return 'it';
  }, [geoCountry]);

  const lang: LangCode = selection === 'auto' ? detectedLang : selection;

  useEffect(() => {
    try {
      if (selection === 'auto') vaultSet(UI_LANG_PREF_NAME, 'auto');
      else vaultSet(UI_LANG_PREF_NAME, selection);
    } catch (e) {
      // ignore
    }
    // Aggiorna attributo lingua del documento per coerenza
    try {
      if (typeof document !== 'undefined') document.documentElement.setAttribute('lang', lang);
    } catch (e) {
      // ignore
    }
  }, [selection, lang]);

  const setLang = useCallback((l: LangCode | 'auto') => {
    setSelection(l);
  }, []);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      const entry = DICT[key];
      let str = entry ? entry[lang] || entry[entry['it'] ? 'it' : 'en'] || key : key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        }
      }
      return str;
    },
    [lang]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({ lang, selection, setLang, t, detectedLang, setGeoCountry }),
    [lang, selection, setLang, t, detectedLang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    // Fallback di sicurezza: nessuna traduzione, lingua italiana
    return {
      lang: 'it',
      selection: 'auto',
      setLang: () => {},
      setGeoCountry: () => {},
      t: (key: string) => DICT[key]?.it || key,
      detectedLang: 'it',
    };
  }
  return ctx;
}