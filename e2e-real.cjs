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

  console.log('=> Apertura app su http://localhost:5176');
  await page.goto('http://localhost:5176', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(5000);

  console.log(`Dopo caricamento iniziale: ${errors.length} page errori, ${consoleErrors.length} console errori`);
  errors.forEach(e => console.log('  -', e));
  consoleErrors.forEach(e => console.log('  -', e));

  // Funzione helper per swipe orizzontale usando tastiere (ArrowLeft/ArrowRight)
  async function swipeLeft() {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(1000);
  }
  async function swipeRight() {
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(1000);
  }

  // Visita tutte le 11 pagine orizzontali usando tastiera
  console.log('\n=> Navigazione pagine orizzontali 0→10');
  // Home è indice 5. Andiamo a destra (indici 6-10)
  for (let i = 6; i <= 10; i++) {
    const beforeErrors = errors.length;
    const beforeConsole = consoleErrors.length;
    await swipeLeft();
    if (errors.length > beforeErrors || consoleErrors.length > beforeConsole) {
      console.log(`  Pagina ${i}: NUOVI ERRORI`);
      errors.slice(beforeErrors).forEach(e => console.log('    -', e));
      consoleErrors.slice(beforeConsole).forEach(e => console.log('    -', e));
    } else {
      console.log(`  Pagina ${i}: OK`);
    }
  }
  // Torniamo a Home e andiamo a sinistra (indici 4-0)
  for (let i = 4; i >= 0; i--) {
    const beforeErrors = errors.length;
    const beforeConsole = consoleErrors.length;
    await swipeRight();
    if (errors.length > beforeErrors || consoleErrors.length > beforeConsole) {
      console.log(`  Pagina ${i}: NUOVI ERRORI`);
      errors.slice(beforeErrors).forEach(e => console.log('    -', e));
      consoleErrors.slice(beforeConsole).forEach(e => console.log('    -', e));
    } else {
      console.log(`  Pagina ${i}: OK`);
    }
  }

  // Test livelli verticali usando swipe verticale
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

  // Ritorno a Home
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
