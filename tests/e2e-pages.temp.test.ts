import { test, expect } from 'playwright';

const BASE = 'http://localhost:5173';

const PAGE_LABELS = [
  'Soccorso', 'Vetrina', 'Pubblicità', 'Defiance', 'Chat', 'HOME',
  'Marketplace', 'Market Esterni', 'Km 0', 'ActionFlow', 'Profilo',
];

test('visit all 11 horizontal pages and 4 vertical levels, capture runtime errors', async ({ page }) => {
  const errors: string[] = [];
  const consoleErrors: string[] = [];

  page.on('pageerror', (err) => errors.push(`PAGE ERROR: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`CONSOLE ERROR: ${msg.text()}`);
  });

  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 30000 });

  // Attendi che l'app si monti
  await page.waitForTimeout(3000);

  // Controlla che non ci siano errori iniziali
  expect(errors.length).toBe(0);
  expect(consoleErrors.length).toBe(0);

  // Visita tutte le 11 pagine orizzontali tramite swipe o navigazione
  // Usiamo click sui bottoni del menu o swipe orizzontale
  for (let i = 0; i < 11; i++) {
    await page.waitForTimeout(1000);
    const currentErrors = [...errors];
    const currentConsole = [...consoleErrors];
    // Prova a navigare alla pagina i tramite swipe orizzontale
    // La home è all'indice 5, quindi swipe a sinistra va a indici > 5, swipe a destra va a indici < 5
    if (i > 5) {
      // swipe sinistra (da home verso destra: indici crescenti)
      await page.evaluate(() => {
        const evt = new TouchEvent('touchstart', { touches: [{ clientX: 900, clientY: 500 }] });
        window.dispatchEvent(evt);
      });
      await page.mouse.move(900, 500);
      await page.mouse.down();
      await page.mouse.move(100, 500);
      await page.mouse.up();
    } else if (i < 5) {
      // swipe destra (verso indici minori)
      await page.evaluate(() => {
        const evt = new TouchEvent('touchstart', { touches: [{ clientX: 100, clientY: 500 }] });
        window.dispatchEvent(evt);
      });
      await page.mouse.move(100, 500);
      await page.mouse.down();
      await page.mouse.move(900, 500);
      await page.mouse.up();
    }
    await page.waitForTimeout(1500);

    if (errors.length > currentErrors.length || consoleErrors.length > currentConsole.length) {
      console.log(`Pagina ${i} ha generato errori`);
      console.log('Errori:', errors.slice(currentErrors.length));
      console.log('Console:', consoleErrors.slice(currentConsole.length));
    }
  }

  // Test livelli verticali (swipe verticale su Home)
  // Torna prima a Home (indice 5)
  await page.waitForTimeout(1000);

  // Livello 1: GEO (swipe SU su Home)
  await page.mouse.move(500, 500);
  await page.mouse.down();
  await page.mouse.move(500, 100);
  await page.mouse.up();
  await page.waitForTimeout(2000);

  const v1errors = [...errors];
  const v1console = [...consoleErrors];

  // Livello 2: MAPPA (swipe SU da GEO)
  await page.mouse.move(500, 500);
  await page.mouse.down();
  await page.mouse.move(500, 100);
  await page.mouse.up();
  await page.waitForTimeout(2000);

  const v2errors = [...errors];
  const v2console = [...consoleErrors];

  // Livello 3: METEO (swipe SU da MAPPA)
  await page.mouse.move(500, 500);
  await page.mouse.down();
  await page.mouse.move(500, 100);
  await page.mouse.up();
  await page.waitForTimeout(2000);

  const v3errors = [...errors];
  const v3console = [...consoleErrors];

  // Torna a Home (swipe GIÙ)
  await page.mouse.move(500, 500);
  await page.mouse.down();
  await page.mouse.move(500, 900);
  await page.mouse.up();
  await page.waitForTimeout(2000);

  console.log('=== RIEPILOGO ERRORI ===');
  console.log('Page errors totali:', errors.length);
  errors.forEach(e => console.log(' -', e));
  console.log('Console errors totali:', consoleErrors.length);
  consoleErrors.forEach(e => console.log(' -', e));

  expect(errors.length).toBe(0);
  expect(consoleErrors.length).toBe(0);
});
