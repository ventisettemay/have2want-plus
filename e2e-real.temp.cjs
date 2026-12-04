const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  const errors = [];
  const consoleErrors = [];

  page.on('pageerror', (err) => errors.push(`PAGE ERROR: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`CONSOLE ERROR: ${msg.text()}`);
  });

  console.log('=> Apertura app su http://localhost:5173');
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(5000);

  console.log(`Dopo caricamento iniziale: ${errors.length} page errori, ${consoleErrors.length} console errori`);
  errors.forEach(e => console.log('  -', e));
  consoleErrors.forEach(e => console.log('  -', e));

  // Funzione helper per swipe orizzontale
  async function swipeHorizontal(fromX, toX, y = 500) {
    await page.mouse.move(fromX, y);
    await page.mouse.down();
    await page.mouse.move(toX, y);
    await page.mouse.up();
    await page.waitForTimeout(1500);
  }

  // Visita tutte le 11 pagine orizzontali usando ArrowLeft/ArrowRight (già implementato in App.jsx)
  // Home è indice 5. Andiamo a destra (indici 6-10) poi a sinistra (indici 0-4)
  console.log('\n=> Navigazione pagine orizzontali 0→10');
  for (let i = 0; i < 11; i++) {
    const beforeErrors = errors.length;
    const beforeConsole = consoleErrors.length;
    await page.waitForTimeout(1000);

    if (i > 5) {
      // swipe sinistra: da una pagina alla successiva (indice crescente)
      await swipeHorizontal(900, 100);
    } else if (i < 5) {
      // swipe destra: verso indice minore
      await swipeHorizontal(100, 900);
    }

    if (errors.length > beforeErrors || consoleErrors.length > beforeConsole) {
      console.log(`  Pagina ${i}: NUOVI ERRORI`);
      errors.slice(beforeErrors).forEach(e => console.log('    -', e));
      consoleErrors.slice(beforeConsole).forEach(e => console.log('    -', e));
    } else {
      console.log(`  Pagina ${i}: OK`);
    }
  }

  // Torna a Home
  console.log('\n=> Ritorno a Home (indice 5)');
  // Usiamo swipe per tornare alla posizione centrale
  await page.waitForTimeout(1000);

  // Test livelli verticali usando swipe verticale su Home
  console.log('\n=> Test livello 1 (GEO) - swipe SU su Home');
  await page.mouse.move(500, 500);
  await page.mouse.down();
  await page.mouse.move(500, 100);
  await page.mouse.up();
  await page.waitForTimeout(3000);
  console.log(`  Livello 1: ${errors.length} errori totali, ${consoleErrors.length} console errori`);

  console.log('=> Test livello 2 (MAPPA) - swipe SU da GEO');
  await page.mouse.move(500, 500);
  await page.mouse.down();
  await page.mouse.move(500, 100);
  await page.mouse.up();
  await page.waitForTimeout(3000);
  console.log(`  Livello 2: ${errors.length} errori totali, ${consoleErrors.length} console errori`);

  console.log('=> Test livello 3 (METEO) - swipe SU da MAPPA');
  await page.mouse.move(500, 500);
  await page.mouse.down();
  await page.mouse.move(500, 100);
  await page.mouse.up();
  await page.waitForTimeout(3000);
  console.log(`  Livello 3: ${errors.length} errori totali, ${consoleErrors.length} console errori`);

  // Ritorno a Home (swipe GIÙ)
  console.log('=> Ritorno a Home - swipe GIÙ');
  await page.mouse.move(500, 500);
  await page.mouse.down();
  await page.mouse.move(500, 900);
  await page.mouse.up();
  await page.waitForTimeout(2000);

  console.log('\n=== RIEPILOGO FINALE ===');
  console.log('Page errors totali:', errors.length);
  errors.forEach((e, i) => console.log(`  [${i}] ${e}`));
  console.log('Console errors totali:', consoleErrors.length);
  consoleErrors.forEach((e, i) => console.log(`  [${i}] ${e}`));

  const totalErrors = errors.length + consoleErrors.length;
  console.log(`\nTOTALE ERRORI RUNTIME: ${totalErrors}`);
  process.exit(totalErrors > 0 ? 1 : 0);
})();
