import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import BusinessSponsorModal from '../src/components/have2want/BusinessSponsorModal';

describe('Registrazione esercente: passo gratuito', () => {
  const html = renderToStaticMarkup(
    React.createElement(BusinessSponsorModal, { isOpen: true, onClose: () => {} })
  );

  it('apre sul passo "La tua attività" senza prezzo', () => {
    expect(html).toContain('La tua attività');
    expect(html).toContain('Crea scheda e QR (gratis)');
    expect(html).toContain('Nessun costo');
    expect(html).not.toContain('Attiva (');
  });

  it('non mostra i campi della campagna a pagamento', () => {
    expect(html).not.toContain('TX Hash Pi Wallet');
    expect(html).not.toContain('Campagna (facoltativa)');
  });

  it('chiede i dati minimi della scheda', () => {
    ['Nome attività', 'Categoria', 'Città', 'Descrizione'].forEach((label) => {
      expect(html).toContain(label);
    });
  });
});
