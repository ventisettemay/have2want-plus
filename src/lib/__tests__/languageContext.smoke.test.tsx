import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { LanguageProvider, useLanguage } from '@/lib/LanguageContext';

// Consumer che usa l'hook come farebbe un vero componente
const Consumer = () => {
  const { t, lang } = useLanguage();
  return React.createElement('div', null, `${lang}:${t('nav.home')}`);
};

describe('LanguageContext SSR smoke (no #321)', () => {
  it('renderizza senza invalid hook call e produce testo tradotto', () => {
    const html = renderToString(
      React.createElement(LanguageProvider, null, React.createElement(Consumer))
    );
    // Deve contenere la lingua e la traduzione di nav.home (fallback 'it' in node)
    expect(html).toMatch(/it:Globo \/ Home|en:Globe \/ Home/);
  });
});