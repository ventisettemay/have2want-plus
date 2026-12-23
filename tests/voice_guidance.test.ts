import { describe, it, expect } from 'vitest';
import {
  normalizeGuidanceLanguage,
  resolveGuidanceLanguage,
  guidanceSpeechTag,
  buildLocalizedInstruction,
  buildDistanceAnnouncement,
  pickGuidanceVoice,
} from '../src/lib/voiceGuidance';

describe('voiceGuidance — lingua della voce guida', () => {
  it('normalizza codici regionali e alias storici', () => {
    expect(normalizeGuidanceLanguage('de-CH')).toBe('de');
    expect(normalizeGuidanceLanguage('pt-BR')).toBe('pt');
    expect(normalizeGuidanceLanguage('zh-TW')).toBe('zh');
    expect(normalizeGuidanceLanguage('nb-NO')).toBe('no');
    expect(normalizeGuidanceLanguage('iw')).toBe('he');
    expect(normalizeGuidanceLanguage('it_IT')).toBe('it');
    expect(normalizeGuidanceLanguage('und')).toBeNull();
    expect(normalizeGuidanceLanguage('xx')).toBeNull();
    expect(normalizeGuidanceLanguage(null)).toBeNull();
  });

  it('preferisce il browser, poi il paese rilevato da IP, poi inglese', () => {
    expect(
      resolveGuidanceLanguage({ navigatorLanguage: 'fr-FR', placeLanguage: 'de' })
    ).toBe('fr');
    expect(resolveGuidanceLanguage({ navigatorLanguage: 'xx', placeLanguage: 'de-AT' })).toBe('de');
    expect(resolveGuidanceLanguage({ placeLanguage: null })).toBe('en');
  });

  it('espone il tag BCP47 per la sintesi vocale', () => {
    expect(guidanceSpeechTag('it')).toBe('it-IT');
    expect(guidanceSpeechTag('de')).toBe('de-DE');
    expect(guidanceSpeechTag('no')).toBe('nb-NO');
  });
});

describe('voiceGuidance — istruzioni tradotte', () => {
  const turnRight = {
    name: 'Via Roma',
    maneuverType: 'turn',
    maneuverModifier: 'right',
  };

  it('traduce la svolta con il nome della strada in italiano, inglese, francese e tedesco', () => {
    expect(buildLocalizedInstruction(turnRight, 'it')).toBe('Svolta a destra su Via Roma');
    expect(buildLocalizedInstruction(turnRight, 'en')).toBe('Turn right onto Via Roma');
    expect(buildLocalizedInstruction(turnRight, 'fr')).toBe('Tournez à droite sur Via Roma');
    expect(buildLocalizedInstruction(turnRight, 'de')).toBe('Biege rechts ab auf Via Roma');
  });

  it('usa il numero di uscita della rotatoria quando disponibile', () => {
    const roundabout = { name: 'Rotonda Nord', maneuverType: 'roundabout', exitNumber: 3 };
    expect(buildLocalizedInstruction(roundabout, 'it')).toBe('Alla rotonda prendi la 3ª uscita');
    expect(buildLocalizedInstruction(roundabout, 'en')).toBe('At the roundabout take exit 3');
    expect(buildLocalizedInstruction({ maneuverType: 'roundabout' }, 'en')).toBe(
      'At the roundabout take the exit'
    );
  });

  it('gestisce arrivo, inversione a U e bivio', () => {
    expect(buildLocalizedInstruction({ maneuverType: 'arrive' }, 'it')).toBe(
      'Sei arrivato a destinazione'
    );
    expect(buildLocalizedInstruction({ maneuverType: 'turn', maneuverModifier: 'uturn' }, 'en')).toBe(
      'Make a U-turn'
    );
    expect(
      buildLocalizedInstruction({ maneuverType: 'fork', maneuverModifier: 'slight left' }, 'de')
    ).toBe('Halte dich an der Gabelung links');
  });

  it('ignora i nomi strada segnaposto e i passi senza tipo manovra', () => {
    expect(buildLocalizedInstruction({ name: 'Strada locale', maneuverType: 'turn', maneuverModifier: 'left' }, 'en')).toBe(
      'Turn left'
    );
    expect(buildLocalizedInstruction({ instruction: 'Svolta a destra su Via Condotti' }, 'en')).toBe(
      'Svolta a destra su Via Condotti'
    );
  });

  it('traduce le lingue non europee', () => {
    expect(buildLocalizedInstruction(turnRight, 'ar')).toBe('انعطف يمينًا على Via Roma');
    expect(buildLocalizedInstruction(turnRight, 'ja')).toBe('右折 Via Romaへ');
    expect(buildLocalizedInstruction({ maneuverType: 'arrive' }, 'zh')).toBe('您已到达目的地');
  });
});

describe('voiceGuidance — annuncio con distanza', () => {
  it('formatta metri e chilometri nella lingua scelta', () => {
    expect(buildDistanceAnnouncement(300, 'Svolta a destra', 'it')).toBe('Tra 300 metri: Svolta a destra');
    expect(buildDistanceAnnouncement(300, 'Turn right', 'en')).toBe('In 300 meters: Turn right');
    const french = buildDistanceAnnouncement(1500, 'Tournez à droite', 'fr').replace(/[\u00a0\u202f]/g, ' ');
    expect(french).toBe('Dans 1,5 kilomètre : Tournez à droite');
  });

  it('arrotonda i metri e non scende sotto i 10', () => {
    expect(buildDistanceAnnouncement(4, 'X', 'it')).toBe('Tra 10 metri: X');
    expect(buildDistanceAnnouncement(1247, 'X', 'en')).toBe('In 1.2 kilometers: X');
  });
});

describe('voiceGuidance — scelta della voce installata', () => {
  const voices = [
    { lang: 'en-US', name: 'Samantha', localService: true },
    { lang: 'fr-FR', name: 'Thomas', localService: true },
    { lang: 'fr-CA', name: 'Amelie', localService: false },
  ];

  it('preferisce la corrispondenza esatta del tag', () => {
    expect(pickGuidanceVoice(voices, 'en')?.name).toBe('Samantha');
  });

  it('ripiega sulla stessa lingua se il tag esatto manca', () => {
    expect(pickGuidanceVoice(voices, 'fr')?.name).toBe('Thomas');
  });

  it('restituisce null quando il browser non ha la voce', () => {
    expect(pickGuidanceVoice(voices, 'de')).toBeNull();
    expect(pickGuidanceVoice(null, 'de')).toBeNull();
  });
});
