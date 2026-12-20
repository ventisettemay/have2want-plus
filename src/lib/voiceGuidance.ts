// Indicazioni vocali di navigazione nella lingua dell'utente.
// La lingua viene scelta così: profilo utente -> lingua del browser -> lingua del paese rilevato da IP -> inglese.

export type GuidanceLanguage =
  | 'it'
  | 'en'
  | 'fr'
  | 'es'
  | 'de'
  | 'pt'
  | 'nl'
  | 'pl'
  | 'el'
  | 'tr'
  | 'ru'
  | 'uk'
  | 'ar'
  | 'he'
  | 'fa'
  | 'hi'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'id'
  | 'vi'
  | 'th'
  | 'sv'
  | 'da'
  | 'no'
  | 'fi'
  | 'cs'
  | 'ro'
  | 'hu';

interface PhraseSet {
  bcp47: string;
  prefix: (distance: string) => string;
  depart: string;
  continue: string;
  uturn: string;
  left: string;
  right: string;
  sharpLeft: string;
  sharpRight: string;
  slightLeft: string;
  slightRight: string;
  roundabout: (exit: number | null) => string;
  merge: string;
  onRamp: string;
  offRamp: string;
  forkLeft: string;
  forkRight: string;
  arrive: string;
  onto: (street: string) => string;
}

const PHRASES: Record<GuidanceLanguage, PhraseSet> = {
  it: {
    bcp47: 'it-IT',
    prefix: (d) => `Tra ${d}: `,
    depart: 'Parti',
    continue: 'Prosegui dritto',
    uturn: 'Fai inversione a U',
    left: 'Svolta a sinistra',
    right: 'Svolta a destra',
    sharpLeft: 'Svolta stretta a sinistra',
    sharpRight: 'Svolta stretta a destra',
    slightLeft: 'Tieni la sinistra',
    slightRight: 'Tieni la destra',
    roundabout: (n) => (n ? `Alla rotonda prendi la ${n}ª uscita` : "Alla rotonda prendi l'uscita"),
    merge: 'Immettiti',
    onRamp: 'Prendi lo svincolo',
    offRamp: "Prendi l'uscita",
    forkLeft: 'Al bivio tieni la sinistra',
    forkRight: 'Al bivio tieni la destra',
    arrive: 'Sei arrivato a destinazione',
    onto: (s) => `su ${s}`,
  },
  en: {
    bcp47: 'en-US',
    prefix: (d) => `In ${d}: `,
    depart: 'Depart',
    continue: 'Continue straight',
    uturn: 'Make a U-turn',
    left: 'Turn left',
    right: 'Turn right',
    sharpLeft: 'Turn sharp left',
    sharpRight: 'Turn sharp right',
    slightLeft: 'Keep left',
    slightRight: 'Keep right',
    roundabout: (n) => (n ? `At the roundabout take exit ${n}` : 'At the roundabout take the exit'),
    merge: 'Merge',
    onRamp: 'Take the ramp',
    offRamp: 'Take the exit',
    forkLeft: 'At the fork keep left',
    forkRight: 'At the fork keep right',
    arrive: 'You have arrived at your destination',
    onto: (s) => `onto ${s}`,
  },
  fr: {
    bcp47: 'fr-FR',
    prefix: (d) => `Dans ${d} : `,
    depart: 'Partez',
    continue: 'Continuez tout droit',
    uturn: 'Faites demi-tour',
    left: 'Tournez à gauche',
    right: 'Tournez à droite',
    sharpLeft: 'Tournez fortement à gauche',
    sharpRight: 'Tournez fortement à droite',
    slightLeft: 'Restez à gauche',
    slightRight: 'Restez à droite',
    roundabout: (n) => (n ? `Au rond-point, prenez la sortie ${n}` : 'Au rond-point, prenez la sortie'),
    merge: 'Insérez-vous',
    onRamp: "Prenez la bretelle d'accès",
    offRamp: 'Prenez la sortie',
    forkLeft: 'À la fourche, restez à gauche',
    forkRight: 'À la fourche, restez à droite',
    arrive: 'Vous êtes arrivé à destination',
    onto: (s) => `sur ${s}`,
  },
  es: {
    bcp47: 'es-ES',
    prefix: (d) => `En ${d}: `,
    depart: 'Sal',
    continue: 'Continúa recto',
    uturn: 'Da la vuelta',
    left: 'Gira a la izquierda',
    right: 'Gira a la derecha',
    sharpLeft: 'Gira cerrado a la izquierda',
    sharpRight: 'Gira cerrado a la derecha',
    slightLeft: 'Mantente a la izquierda',
    slightRight: 'Mantente a la derecha',
    roundabout: (n) => (n ? `En la rotonda, toma la salida ${n}` : 'En la rotonda, toma la salida'),
    merge: 'Incorpórate',
    onRamp: 'Toma la incorporación',
    offRamp: 'Toma la salida',
    forkLeft: 'En la bifurcación, mantente a la izquierda',
    forkRight: 'En la bifurcación, mantente a la derecha',
    arrive: 'Has llegado a tu destino',
    onto: (s) => `hacia ${s}`,
  },
  de: {
    bcp47: 'de-DE',
    prefix: (d) => `In ${d}: `,
    depart: 'Starte',
    continue: 'Fahre geradeaus',
    uturn: 'Wende',
    left: 'Biege links ab',
    right: 'Biege rechts ab',
    sharpLeft: 'Biege scharf links ab',
    sharpRight: 'Biege scharf rechts ab',
    slightLeft: 'Halte dich links',
    slightRight: 'Halte dich rechts',
    roundabout: (n) => (n ? `Nimm im Kreisverkehr die ${n}. Ausfahrt` : 'Nimm im Kreisverkehr die Ausfahrt'),
    merge: 'Fahre ein',
    onRamp: 'Nimm die Auffahrt',
    offRamp: 'Nimm die Ausfahrt',
    forkLeft: 'Halte dich an der Gabelung links',
    forkRight: 'Halte dich an der Gabelung rechts',
    arrive: 'Du hast dein Ziel erreicht',
    onto: (s) => `auf ${s}`,
  },
  pt: {
    bcp47: 'pt-PT',
    prefix: (d) => `Em ${d}: `,
    depart: 'Parta',
    continue: 'Siga em frente',
    uturn: 'Faça inversão de marcha',
    left: 'Vire à esquerda',
    right: 'Vire à direita',
    sharpLeft: 'Vire acentuadamente à esquerda',
    sharpRight: 'Vire acentuadamente à direita',
    slightLeft: 'Mantenha-se à esquerda',
    slightRight: 'Mantenha-se à direita',
    roundabout: (n) => (n ? `Na rotunda, apanhe a ${n}.ª saída` : 'Na rotunda, apanhe a saída'),
    merge: 'Insira-se',
    onRamp: 'Apanhe o acesso',
    offRamp: 'Apanhe a saída',
    forkLeft: 'Na bifurcação, mantenha-se à esquerda',
    forkRight: 'Na bifurcação, mantenha-se à direita',
    arrive: 'Chegou ao seu destino',
    onto: (s) => `para ${s}`,
  },
  nl: {
    bcp47: 'nl-NL',
    prefix: (d) => `Over ${d}: `,
    depart: 'Vertrek',
    continue: 'Ga rechtdoor',
    uturn: 'Keer om',
    left: 'Sla linksaf',
    right: 'Sla rechtsaf',
    sharpLeft: 'Sla scherp linksaf',
    sharpRight: 'Sla scherp rechtsaf',
    slightLeft: 'Houd links aan',
    slightRight: 'Houd rechts aan',
    roundabout: (n) => (n ? `Neem op de rotonde de ${n}e afslag` : 'Neem op de rotonde de afslag'),
    merge: 'Voeg in',
    onRamp: 'Neem de oprit',
    offRamp: 'Neem de afrit',
    forkLeft: 'Houd bij de splitsing links aan',
    forkRight: 'Houd bij de splitsing rechts aan',
    arrive: 'U bent op uw bestemming aangekomen',
    onto: (s) => `naar ${s}`,
  },
  pl: {
    bcp47: 'pl-PL',
    prefix: (d) => `Za ${d}: `,
    depart: 'Ruszaj',
    continue: 'Jedź prosto',
    uturn: 'Zawróć',
    left: 'Skręć w lewo',
    right: 'Skręć w prawo',
    sharpLeft: 'Skręć ostro w lewo',
    sharpRight: 'Skręć ostro w prawo',
    slightLeft: 'Trzymaj się lewej',
    slightRight: 'Trzymaj się prawej',
    roundabout: (n) => (n ? `Na rondzie zjedź ${n}. zjazdem` : 'Na rondzie zjedź zjazdem'),
    merge: 'Włącz się do ruchu',
    onRamp: 'Wjedź na łącznicę',
    offRamp: 'Zjedź z drogi',
    forkLeft: 'Na rozwidleniu trzymaj się lewej',
    forkRight: 'Na rozwidleniu trzymaj się prawej',
    arrive: 'Dotarłeś do celu',
    onto: (s) => `na ${s}`,
  },
  el: {
    bcp47: 'el-GR',
    prefix: (d) => `Σε ${d}: `,
    depart: 'Ξεκίνα',
    continue: 'Συνέχισε ευθεία',
    uturn: 'Κάνε αναστροφή',
    left: 'Στρίψε αριστερά',
    right: 'Στρίψε δεξιά',
    sharpLeft: 'Στρίψε απότομα αριστερά',
    sharpRight: 'Στρίψε απότομα δεξιά',
    slightLeft: 'Μείνε αριστερά',
    slightRight: 'Μείνε δεξιά',
    roundabout: (n) => (n ? `Στον κυκλικό κόμβο πάρε την ${n}η έξοδο` : 'Στον κυκλικό κόμβο πάρε την έξοδο'),
    merge: 'Μπες στο ρεύμα',
    onRamp: 'Πάρε την είσοδο',
    offRamp: 'Πάρε την έξοδο',
    forkLeft: 'Στη διακλάδωση μείνε αριστερά',
    forkRight: 'Στη διακλάδωση μείνε δεξιά',
    arrive: 'Έφτασες στον προορισμό σου',
    onto: (s) => `στην ${s}`,
  },
  tr: {
    bcp47: 'tr-TR',
    prefix: (d) => `${d} sonra: `,
    depart: 'Yola çık',
    continue: 'Düz devam et',
    uturn: 'U dönüşü yap',
    left: 'Sola dön',
    right: 'Sağa dön',
    sharpLeft: 'Keskin sola dön',
    sharpRight: 'Keskin sağa dön',
    slightLeft: 'Solda kal',
    slightRight: 'Sağda kal',
    roundabout: (n) => (n ? `Dönel kavşakta ${n}. çıkışı kullan` : 'Dönel kavşakta çıkışı kullan'),
    merge: 'Yola katıl',
    onRamp: 'Bağlantı yoluna gir',
    offRamp: 'Çıkışa gir',
    forkLeft: 'Çatalda solda kal',
    forkRight: 'Çatalda sağda kal',
    arrive: 'Hedefine ulaştın',
    onto: (s) => `${s} yoluna`,
  },
  ru: {
    bcp47: 'ru-RU',
    prefix: (d) => `Через ${d}: `,
    depart: 'Начните движение',
    continue: 'Продолжайте прямо',
    uturn: 'Развернитесь',
    left: 'Поверните налево',
    right: 'Поверните направо',
    sharpLeft: 'Резко поверните налево',
    sharpRight: 'Резко поверните направо',
    slightLeft: 'Держитесь левее',
    slightRight: 'Держитесь правее',
    roundabout: (n) =>
      n ? `На круговом движении сверните на ${n}-й выезд` : 'На круговом движении сверните на выезд',
    merge: 'Вливайтесь в поток',
    onRamp: 'Выезжайте на съезд',
    offRamp: 'Сверните на выезд',
    forkLeft: 'На развилке держитесь левее',
    forkRight: 'На развилке держитесь правее',
    arrive: 'Вы прибыли в пункт назначения',
    onto: (s) => `на ${s}`,
  },
  uk: {
    bcp47: 'uk-UA',
    prefix: (d) => `Через ${d}: `,
    depart: 'Рушайте',
    continue: 'Продовжуйте прямо',
    uturn: 'Розверніться',
    left: 'Поверніть ліворуч',
    right: 'Поверніть праворуч',
    sharpLeft: 'Різко ліворуч',
    sharpRight: 'Різко праворуч',
    slightLeft: 'Тримайтеся ліворуч',
    slightRight: 'Тримайтеся праворуч',
    roundabout: (n) => (n ? `На круговому русі оберіть ${n}-й виїзд` : 'На круговому русі оберіть виїзд'),
    merge: 'Влийтеся в потік',
    onRamp: 'Виїжджайте на з’їзд',
    offRamp: 'З’їдьте',
    forkLeft: 'На розвилці тримайтеся ліворуч',
    forkRight: 'На розвилці тримайтеся праворуч',
    arrive: 'Ви прибули до місця призначення',
    onto: (s) => `на ${s}`,
  },
  ar: {
    bcp47: 'ar-SA',
    prefix: (d) => `بعد ${d}: `,
    depart: 'انطلق',
    continue: 'تابع مباشرة',
    uturn: 'استدر للخلف',
    left: 'انعطف يسارًا',
    right: 'انعطف يمينًا',
    sharpLeft: 'انعطف بحدة يسارًا',
    sharpRight: 'انعطف بحدة يمينًا',
    slightLeft: 'ابقَ على اليسار',
    slightRight: 'ابقَ على اليمين',
    roundabout: (n) => (n ? `في الدوار اسلك المخرج ${n}` : 'في الدوار اسلك المخرج'),
    merge: 'اندمج مع الطريق',
    onRamp: 'اسلك المدخل',
    offRamp: 'اسلك المخرج',
    forkLeft: 'عند المفترق ابقَ على اليسار',
    forkRight: 'عند المفترق ابقَ على اليمين',
    arrive: 'لقد وصلت إلى وجهتك',
    onto: (s) => `على ${s}`,
  },
  he: {
    bcp47: 'he-IL',
    prefix: (d) => `בעוד ${d}: `,
    depart: 'צא לדרך',
    continue: 'המשך ישר',
    uturn: 'בצע פניית פרסה',
    left: 'פנה שמאלה',
    right: 'פנה ימינה',
    sharpLeft: 'פנייה חדה שמאלה',
    sharpRight: 'פנייה חדה ימינה',
    slightLeft: 'היצמד לשמאל',
    slightRight: 'היצמד לימין',
    roundabout: (n) => (n ? `בכיכר קח את היציאה ה-${n}` : 'בכיכר קח את היציאה'),
    merge: 'השתלב',
    onRamp: 'עלה על הכניסה',
    offRamp: 'צא ביציאה',
    forkLeft: 'בהתפצלות היצמד לשמאל',
    forkRight: 'בהתפצלות היצמד לימין',
    arrive: 'הגעת ליעד',
    onto: (s) => `אל ${s}`,
  },
  fa: {
    bcp47: 'fa-IR',
    prefix: (d) => `پس از ${d}: `,
    depart: 'حرکت کنید',
    continue: 'مستقیم بروید',
    uturn: 'دور بزنید',
    left: 'به چپ بپیچید',
    right: 'به راست بپیچید',
    sharpLeft: 'به چپ تند بپیچید',
    sharpRight: 'به راست تند بپیچید',
    slightLeft: 'سمت چپ بمانید',
    slightRight: 'سمت راست بمانید',
    roundabout: (n) => (n ? `در میدان از خروجی ${n} استفاده کنید` : 'در میدان از خروجی استفاده کنید'),
    merge: 'ادغام شوید',
    onRamp: 'وارد رمپ شوید',
    offRamp: 'از رمپ خارج شوید',
    forkLeft: 'در دوراهی سمت چپ بمانید',
    forkRight: 'در دوراهی سمت راست بمانید',
    arrive: 'به مقصد رسیدید',
    onto: (s) => `به ${s}`,
  },
  hi: {
    bcp47: 'hi-IN',
    prefix: (d) => `${d} बाद: `,
    depart: 'चलें',
    continue: 'सीधे चलें',
    uturn: 'यू-टर्न लें',
    left: 'बाएँ मुड़ें',
    right: 'दाएँ मुड़ें',
    sharpLeft: 'तेज़ बाएँ मुड़ें',
    sharpRight: 'तेज़ दाएँ मुड़ें',
    slightLeft: 'बाएँ रहें',
    slightRight: 'दाएँ रहें',
    roundabout: (n) => (n ? `गोल चक्कर में ${n}वाँ निकास लें` : 'गोल चक्कर में निकास लें'),
    merge: 'मुख्य सड़क पर मिलें',
    onRamp: 'रैंप पर चढ़ें',
    offRamp: 'निकास लें',
    forkLeft: 'दोराहे पर बाएँ रहें',
    forkRight: 'दोराहे पर दाएँ रहें',
    arrive: 'आप अपने गंतव्य पर पहुँच गए हैं',
    onto: (s) => `${s} पर`,
  },
  zh: {
    bcp47: 'zh-CN',
    prefix: (d) => `${d}后: `,
    depart: '出发',
    continue: '直行',
    uturn: '掉头',
    left: '左转',
    right: '右转',
    sharpLeft: '向左急转',
    sharpRight: '向右急转',
    slightLeft: '靠左行驶',
    slightRight: '靠右行驶',
    roundabout: (n) => (n ? `在环岛走第${n}个出口` : '在环岛选择出口'),
    merge: '汇入车流',
    onRamp: '驶入匝道',
    offRamp: '驶出匝道',
    forkLeft: '在岔路靠左',
    forkRight: '在岔路靠右',
    arrive: '您已到达目的地',
    onto: (s) => `进入${s}`,
  },
  ja: {
    bcp47: 'ja-JP',
    prefix: (d) => `${d}後: `,
    depart: '出発',
    continue: '直進',
    uturn: 'Uターン',
    left: '左折',
    right: '右折',
    sharpLeft: '大きく左折',
    sharpRight: '大きく右折',
    slightLeft: '左側を維持',
    slightRight: '右側を維持',
    roundabout: (n) => (n ? `ロータリーで${n}番目の出口` : 'ロータリーで出口'),
    merge: '合流',
    onRamp: 'ランプに入る',
    offRamp: '出口を出る',
    forkLeft: '分岐で左側を維持',
    forkRight: '分岐で右側を維持',
    arrive: '目的地に到着しました',
    onto: (s) => `${s}へ`,
  },
  ko: {
    bcp47: 'ko-KR',
    prefix: (d) => `${d} 후: `,
    depart: '출발',
    continue: '직진',
    uturn: '유턴',
    left: '좌회전',
    right: '우회전',
    sharpLeft: '급좌회전',
    sharpRight: '급우회전',
    slightLeft: '왼쪽 유지',
    slightRight: '오른쪽 유지',
    roundabout: (n) => (n ? `회전교차로에서 ${n}번째 출구` : '회전교차로에서 출구'),
    merge: '합류',
    onRamp: '진입로 이용',
    offRamp: '출구 이용',
    forkLeft: '분기점에서 왼쪽 유지',
    forkRight: '분기점에서 오른쪽 유지',
    arrive: '목적지에 도착했습니다',
    onto: (s) => `${s} 방면`,
  },
  id: {
    bcp47: 'id-ID',
    prefix: (d) => `Dalam ${d}: `,
    depart: 'Mulai',
    continue: 'Lurus terus',
    uturn: 'Putar balik',
    left: 'Belok kiri',
    right: 'Belok kanan',
    sharpLeft: 'Belok tajam ke kiri',
    sharpRight: 'Belok tajam ke kanan',
    slightLeft: 'Tetap di kiri',
    slightRight: 'Tetap di kanan',
    roundabout: (n) => (n ? `Di bundaran ambil jalan keluar ke-${n}` : 'Di bundaran ambil jalan keluar'),
    merge: 'Gabung',
    onRamp: 'Ambil jalan masuk',
    offRamp: 'Ambil jalan keluar',
    forkLeft: 'Di percabangan tetap di kiri',
    forkRight: 'Di percabangan tetap di kanan',
    arrive: 'Anda telah tiba di tujuan',
    onto: (s) => `ke ${s}`,
  },
  vi: {
    bcp47: 'vi-VN',
    prefix: (d) => `Sau ${d}: `,
    depart: 'Khởi hành',
    continue: 'Đi thẳng',
    uturn: 'Quay đầu',
    left: 'Rẽ trái',
    right: 'Rẽ phải',
    sharpLeft: 'Rẽ gắt sang trái',
    sharpRight: 'Rẽ gắt sang phải',
    slightLeft: 'Đi bên trái',
    slightRight: 'Đi bên phải',
    roundabout: (n) => (n ? `Tại vòng xuyến đi lối ra thứ ${n}` : 'Tại vòng xuyến đi lối ra'),
    merge: 'Nhập làn',
    onRamp: 'Đi vào đường dẫn',
    offRamp: 'Ra khỏi đường dẫn',
    forkLeft: 'Tại ngã ba đi bên trái',
    forkRight: 'Tại ngã ba đi bên phải',
    arrive: 'Bạn đã đến nơi',
    onto: (s) => `vào ${s}`,
  },
  th: {
    bcp47: 'th-TH',
    prefix: (d) => `อีก ${d}: `,
    depart: 'เริ่มเดินทาง',
    continue: 'ตรงไป',
    uturn: 'กลับรถ',
    left: 'เลี้ยวซ้าย',
    right: 'เลี้ยวขวา',
    sharpLeft: 'เลี้ยวซ้ายหักศอก',
    sharpRight: 'เลี้ยวขวาหักศอก',
    slightLeft: 'ชิดซ้าย',
    slightRight: 'ชิดขวา',
    roundabout: (n) => (n ? `ที่วงเวียนใช้ทางออกที่ ${n}` : 'ที่วงเวียนใช้ทางออก'),
    merge: 'รวมเลน',
    onRamp: 'ขึ้นทางลาด',
    offRamp: 'ลงทางออก',
    forkLeft: 'ที่ทางแยกชิดซ้าย',
    forkRight: 'ที่ทางแยกชิดขวา',
    arrive: 'ถึงจุดหมายแล้ว',
    onto: (s) => `ไปยัง ${s}`,
  },
  sv: {
    bcp47: 'sv-SE',
    prefix: (d) => `Om ${d}: `,
    depart: 'Starta',
    continue: 'Fortsätt rakt fram',
    uturn: 'Gör en U-sväng',
    left: 'Sväng vänster',
    right: 'Sväng höger',
    sharpLeft: 'Sväng skarpt vänster',
    sharpRight: 'Sväng skarpt höger',
    slightLeft: 'Håll till vänster',
    slightRight: 'Håll till höger',
    roundabout: (n) => (n ? `I rondellen ta ${n}:e avfarten` : 'I rondellen ta avfarten'),
    merge: 'Anslut',
    onRamp: 'Ta påfarten',
    offRamp: 'Ta avfarten',
    forkLeft: 'Vid delningen håll till vänster',
    forkRight: 'Vid delningen håll till höger',
    arrive: 'Du har nått din destination',
    onto: (s) => `till ${s}`,
  },
  da: {
    bcp47: 'da-DK',
    prefix: (d) => `Om ${d}: `,
    depart: 'Start',
    continue: 'Fortsæt ligeud',
    uturn: 'Lav en U-vending',
    left: 'Drej til venstre',
    right: 'Drej til højre',
    sharpLeft: 'Drej skarpt til venstre',
    sharpRight: 'Drej skarpt til højre',
    slightLeft: 'Hold til venstre',
    slightRight: 'Hold til højre',
    roundabout: (n) => (n ? `I rundkørslen tag ${n}. afkørsel` : 'I rundkørslen tag afkørslen'),
    merge: 'Flet ind',
    onRamp: 'Tag tilkørslen',
    offRamp: 'Tag afkørslen',
    forkLeft: 'Ved forgreningen hold til venstre',
    forkRight: 'Ved forgreningen hold til højre',
    arrive: 'Du er nået frem til din destination',
    onto: (s) => `ad ${s}`,
  },
  no: {
    bcp47: 'nb-NO',
    prefix: (d) => `Om ${d}: `,
    depart: 'Start',
    continue: 'Fortsett rett fram',
    uturn: 'Ta en U-sving',
    left: 'Sving til venstre',
    right: 'Sving til høyre',
    sharpLeft: 'Sving skarpt til venstre',
    sharpRight: 'Sving skarpt til høyre',
    slightLeft: 'Hold til venstre',
    slightRight: 'Hold til høyre',
    roundabout: (n) => (n ? `I rundkjøringen ta ${n}. avkjøring` : 'I rundkjøringen ta avkjøringen'),
    merge: 'Flett inn',
    onRamp: 'Ta påkjøringen',
    offRamp: 'Ta avkjøringen',
    forkLeft: 'Ved delingen hold til venstre',
    forkRight: 'Ved delingen hold til høyre',
    arrive: 'Du har ankommet destinasjonen',
    onto: (s) => `til ${s}`,
  },
  fi: {
    bcp47: 'fi-FI',
    prefix: (d) => `${d} kuluttua: `,
    depart: 'Lähde liikkeelle',
    continue: 'Jatka suoraan',
    uturn: 'Tee U-käännös',
    left: 'Käänny vasemmalle',
    right: 'Käänny oikealle',
    sharpLeft: 'Käänny jyrkästi vasemmalle',
    sharpRight: 'Käänny jyrkästi oikealle',
    slightLeft: 'Pysy vasemmalla',
    slightRight: 'Pysy oikealla',
    roundabout: (n) => (n ? `Liikenneympyrässä ota ${n}. liittymä` : 'Liikenneympyrässä ota liittymä'),
    merge: 'Liity tielle',
    onRamp: 'Aja ramppia ylös',
    offRamp: 'Poistu ramppia',
    forkLeft: 'Haarautumassa pysy vasemmalla',
    forkRight: 'Haarautumassa pysy oikealla',
    arrive: 'Olet saapunut määränpäähän',
    onto: (s) => `tielle ${s}`,
  },
  cs: {
    bcp47: 'cs-CZ',
    prefix: (d) => `Za ${d}: `,
    depart: 'Vyjeď',
    continue: 'Pokračuj rovně',
    uturn: 'Otočte se',
    left: 'Odboč vlevo',
    right: 'Odboč vpravo',
    sharpLeft: 'Odboč ostře vlevo',
    sharpRight: 'Odboč ostře vpravo',
    slightLeft: 'Drž se vlevo',
    slightRight: 'Drž se vpravo',
    roundabout: (n) => (n ? `Na kruhovém objezdu použij ${n}. výjezd` : 'Na kruhovém objezdu použij výjezd'),
    merge: 'Zařaď se',
    onRamp: 'Vjeď na nájezd',
    offRamp: 'Sjeď z dálnice',
    forkLeft: 'Na rozcestí se drž vlevo',
    forkRight: 'Na rozcestí se drž vpravo',
    arrive: 'Dorazil jsi do cíle',
    onto: (s) => `na ${s}`,
  },
  ro: {
    bcp47: 'ro-RO',
    prefix: (d) => `Peste ${d}: `,
    depart: 'Pornește',
    continue: 'Mergeți drept înainte',
    uturn: 'Întoarceți-vă',
    left: 'Virați la stânga',
    right: 'Virați la dreapta',
    sharpLeft: 'Virați brusc la stânga',
    sharpRight: 'Virați brusc la dreapta',
    slightLeft: 'Țineți stânga',
    slightRight: 'Țineți dreapta',
    roundabout: (n) => (n ? `La sensul giratoriu luați a ${n}-a ieșire` : 'La sensul giratoriu luați ieșirea'),
    merge: 'Intrați în flux',
    onRamp: 'Luați breteaua de acces',
    offRamp: 'Luați ieșirea',
    forkLeft: 'La bifurcație țineți stânga',
    forkRight: 'La bifurcație țineți dreapta',
    arrive: 'Ați ajuns la destinație',
    onto: (s) => `pe ${s}`,
  },
  hu: {
    bcp47: 'hu-HU',
    prefix: (d) => `${d} múlva: `,
    depart: 'Induljon el',
    continue: 'Haladjon egyenesen',
    uturn: 'Forduljon meg',
    left: 'Forduljon balra',
    right: 'Forduljon jobbra',
    sharpLeft: 'Forduljon élesen balra',
    sharpRight: 'Forduljon élesen jobbra',
    slightLeft: 'Tartson balra',
    slightRight: 'Tartson jobbra',
    roundabout: (n) => (n ? `A körforgalomban a ${n}. kijáraton hajtson ki` : 'A körforgalomban hajtson ki'),
    merge: 'Soroljon be',
    onRamp: 'Hajtson fel a felhajtóra',
    offRamp: 'Hajtson le a lehajtóra',
    forkLeft: 'Az elágazásnál tartson balra',
    forkRight: 'Az elágazásnál tartson jobbra',
    arrive: 'Megérkezett az úti céljához',
    onto: (s) => `erre: ${s}`,
  },
};

const SUPPORTED = Object.keys(PHRASES) as GuidanceLanguage[];

const LANGUAGE_ALIASES: Record<string, GuidanceLanguage> = {
  nb: 'no',
  nn: 'no',
  iw: 'he',
  in: 'id',
  jw: 'id',
  cmn: 'zh',
  yue: 'zh',
  zsm: 'zh',
  'pt-br': 'pt',
  'pt-pt': 'pt',
  'zh-tw': 'zh',
  'zh-hk': 'zh',
  'zh-cn': 'zh',
};

const PLACEHOLDER_STREETS = new Set([
  'strada locale',
  'tracciato stradale',
  'unnamed road',
  'unbenannte straße',
  'route sans nom',
]);

/** Riduce "de-CH" a "de" e mappa i codici storici (iw, in, nb) sui codici correnti. */
export function normalizeGuidanceLanguage(raw?: string | null): GuidanceLanguage | null {
  if (!raw) return null;
  const value = String(raw).trim().toLowerCase().replace('_', '-');
  if (!value || value === 'und') return null;
  const alias = LANGUAGE_ALIASES[value];
  if (alias) return alias;
  const base = value.split('-')[0];
  const baseAlias = LANGUAGE_ALIASES[base];
  if (baseAlias) return baseAlias;
  return (SUPPORTED as string[]).includes(base) ? (base as GuidanceLanguage) : null;
}

export function resolveGuidanceLanguage(options: {
  profileLanguage?: string | null;
  navigatorLanguage?: string | null;
  placeLanguage?: string | null;
}): GuidanceLanguage {
  return (
    normalizeGuidanceLanguage(options.profileLanguage) ||
    normalizeGuidanceLanguage(options.navigatorLanguage) ||
    normalizeGuidanceLanguage(options.placeLanguage) ||
    'en'
  );
}

export function guidanceSpeechTag(language: GuidanceLanguage): string {
  return PHRASES[language]?.bcp47 || 'en-US';
}

function formatDistance(meters: number, language: GuidanceLanguage): string {
  const value = Math.max(0, Number(meters) || 0);
  const useKm = value >= 1000;
  const amount = useKm ? Math.round((value / 1000) * 10) / 10 : Math.max(10, Math.round(value / 10) * 10);
  try {
    return new Intl.NumberFormat(guidanceSpeechTag(language), {
      style: 'unit',
      unit: useKm ? 'kilometer' : 'meter',
      unitDisplay: 'long',
      maximumFractionDigits: useKm ? 1 : 0,
    }).format(amount);
  } catch {
    return useKm ? `${amount} km` : `${Math.round(amount)} m`;
  }
}

function cleanStreet(name?: string | null): string | null {
  if (!name) return null;
  const value = String(name).trim();
  if (!value) return null;
  if (PLACEHOLDER_STREETS.has(value.toLowerCase())) return null;
  return value;
}

export interface GuidanceStep {
  name?: string | null;
  instruction?: string | null;
  maneuverType?: string | null;
  maneuverModifier?: string | null;
  exitNumber?: number | null;
}

function modifierPhrase(set: PhraseSet, type: string, modifier?: string | null): string {
  const mod = String(modifier || '').toLowerCase();
  if (type === 'fork') {
    return mod.includes('left') ? set.forkLeft : mod.includes('right') ? set.forkRight : set.continue;
  }
  if (mod === 'uturn' || mod === 'u-turn') return set.uturn;
  if (mod === 'sharp left') return set.sharpLeft;
  if (mod === 'sharp right') return set.sharpRight;
  if (mod === 'slight left') return set.slightLeft;
  if (mod === 'slight right') return set.slightRight;
  if (mod === 'left') return set.left;
  if (mod === 'right') return set.right;
  return set.continue;
}

/** Costruisce l'istruzione nella lingua richiesta a partire dal passo OSRM. */
export function buildLocalizedInstruction(step: GuidanceStep | null | undefined, language: GuidanceLanguage): string {
  const set = PHRASES[language] || PHRASES.en;
  if (!step) return set.continue;

  const type = String(step.maneuverType || '').toLowerCase();
  const street = cleanStreet(step.name);
  const onto = street ? ` ${set.onto(street)}` : '';
  const fallback = String(step.instruction || '').trim();

  if (!type) return fallback || `${set.continue}${onto}`;

  switch (type) {
    case 'depart':
      return `${set.depart}${onto}`;
    case 'arrive':
      return set.arrive;
    case 'roundabout':
    case 'rotary':
      return set.roundabout(typeof step.exitNumber === 'number' ? step.exitNumber : null);
    case 'merge':
      return `${set.merge}${onto}`;
    case 'on ramp':
      return `${set.onRamp}${onto}`;
    case 'off ramp':
      return `${set.offRamp}${onto}`;
    case 'fork':
      return modifierPhrase(set, 'fork', step.maneuverModifier);
    case 'turn':
    case 'end of road':
      return `${modifierPhrase(set, 'turn', step.maneuverModifier)}${onto}`;
    case 'continue':
    case 'new name':
    case 'use lane':
      return `${set.continue}${onto}`;
    default:
      return `${set.continue}${onto}`;
  }
}

/** Compone l'annuncio vocale completo: distanza + istruzione. */
export function buildDistanceAnnouncement(
  distanceMeters: number,
  instruction: string,
  language: GuidanceLanguage
): string {
  const set = PHRASES[language] || PHRASES.en;
  return `${set.prefix(formatDistance(distanceMeters, language))}${instruction}`;
}

/** Sceglie una voce installata che corrisponde alla lingua; null se il browser non ne ha. */
export function pickGuidanceVoice(
  voices: Array<{ lang?: string; name?: string; localService?: boolean }> | null | undefined,
  language: GuidanceLanguage
): { lang?: string; name?: string; localService?: boolean } | null {
  const list = Array.isArray(voices) ? voices : [];
  const tag = guidanceSpeechTag(language).toLowerCase();
  const base = tag.split('-')[0];
  const normalized = (v: { lang?: string }) => String(v?.lang || '').toLowerCase().replace('_', '-');
  const exact = list.find((v) => normalized(v) === tag);
  if (exact) return exact;
  const sameLanguage = list.filter((v) => normalized(v).split('-')[0] === base);
  if (sameLanguage.length === 0) return null;
  return sameLanguage.find((v) => v.localService) || sameLanguage[0];
}
