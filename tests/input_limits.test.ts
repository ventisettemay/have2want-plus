import { describe, it, expect } from 'vitest';
import { handleWorkerRequest } from '../worker';
import { MAX_AI_PROMPT_CHARS, isAiPromptTooLong } from '../server/aiAssist';
import { base32Decode } from '../server/piA2uService';
import { auditSuggestion } from '../server/merchantAi';

function postAssist(body: unknown) {
  return handleWorkerRequest(
    new Request('https://app.example/api/ai/assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
    {}
  );
}

describe('Limiti input AI assist', () => {
  it('rifiuta con 413 un prompt oltre 4000 caratteri', async () => {
    const res = await postAssist({ targetSection: 'LISTING', textPrompt: 'a'.repeat(5000) });
    const body = (await res.json()) as any;
    expect(res.status).toBe(413);
    expect(body.success).toBe(false);
    expect(body.error).toBe('Prompt troppo lungo');
  });

  it('accetta un prompt entro il limite', async () => {
    expect(isAiPromptTooLong('a'.repeat(MAX_AI_PROMPT_CHARS))).toBe(false);
    expect(isAiPromptTooLong('a'.repeat(MAX_AI_PROMPT_CHARS + 1))).toBe(true);
  });
});

describe('StrKey Base32: lunghezza massima', () => {
  it('rifiuta una stringa di 200 caratteri', () => {
    expect(() => base32Decode('A'.repeat(200))).toThrow(/troppo lungo/i);
  });

  it('accetta fino a 128 caratteri con padding finale', () => {
    const decoded = base32Decode('A'.repeat(120) + '======');
    expect(decoded.length).toBeGreaterThan(0);
  });
});

describe('Merchant audit: regex lineari', () => {
  it('rimuove scorte inventate senza andare in backtracking', () => {
    const draft = { title: 'Tavolo', description: 'Tavolo in legno', priceEur: '' } as any;
    const result = auditSuggestion(
      { title: 'Tavolo', description: 'Solo ultimi 3  pezzi disponibili' } as any,
      draft,
      {}
    );
    expect(result.flags.some((f) => f.code === 'INVENTED_STOCK')).toBe(true);
  });

  it('gestisce input lungo e ripetitivo senza bloccarsi', () => {
    const draft = { title: 'Sedia', description: 'Sedia', priceEur: '' } as any;
    const started = Date.now();
    const result = auditSuggestion(
      { title: 'Sedia', description: 'ultimi      ' + '9'.repeat(5000) },
      draft,
      {}
    );
    expect(Date.now() - started).toBeLessThan(2000);
    expect(result.sanitizedSuggestion.title).toBeTruthy();
  });
});
