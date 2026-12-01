const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));

  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });

  // 1. Globo presente
  const hasGlobo = await page.locator('text=HAVE2WANT PLUS').isVisible();
  console.log('Globo HAVE2WANT PLUS visibile:', hasGlobo);

  // 2. Nessun errore React #321
  const reactErrors = errors.filter(e => e.includes('321') || e.includes('Invalid Hook') || e.includes('ReferenceError'));
  console.error('ERRORI REACT/CRITICI:', JSON.stringify(reactErrors, null, 2));

  // 3. Nessun bottone extra nella Home (solo Pubblica)
  const pubblicaBtn = await page.locator('button:has-text("Pubblica")').count();
  console.log('Bottoni Pubblica trovati:', pubblicaBtn);

  // 4. Verifica linguette laterali
  const leftTabs = await page.locator('.writing-mode-vertical-rl').count();
  console.log('Linguette laterali trovate:', leftTabs);

  // 5. Naviga verso ChatPage (linguetta a sinistra)
  const chatTab = page.locator('.writing-mode-vertical-rl').filter({ hasText: 'Chat' }).first();
  if (await chatTab.count() > 0) {
    await chatTab.click();
    await page.waitForTimeout(1500);
    const chatVisible = await page.locator('text=Chat & Videochat').isVisible();
    console.log('ChatPage caricata:', chatVisible);
    // Torna indietro
    await page.goBack({ waitUntil: 'networkidle' });
  }

  // 6. Test Mappa (linguetta verticale su)
  const mappaBtn = page.locator('button:has-text("Mappa")').first();
  if (await mappaBtn.count() > 0) {
    await mappaBtn.click();
    await page.waitForTimeout(1500);
    const mappaVisible = await page.locator('text=Mappa 3D').isVisible();
    console.log('MappaPage caricata:', mappaVisible);
    await page.goBack({ waitUntil: 'networkidle' });
  }

  // 7. Test Defiance Pulse
  const defianceTab = page.locator('.writing-mode-vertical-rl').filter({ hasText: 'Defiance' }).first();
  if (await defianceTab.count() > 0) {
    await defianceTab.click();
    await page.waitForTimeout(1500);
    const defianceVisible = await page.locator('text=Defiance Pulse').isVisible();
    console.log('DefiancePage caricata:', defianceVisible);
    await page.goBack({ waitUntil: 'networkidle' });
  }

  // 8. Test Soccorso
  const soccorsoTab = page.locator('.writing-mode-vertical-rl').filter({ hasText: 'Soccorso' }).first();
  if (await soccorsoTab.count() > 0) {
    await soccorsoTab.click();
    await page.waitForTimeout(1500);
    const soccorsoVisible = await page.locator('text=Soccorso').isVisible();
    console.log('SoccorsoPage caricata:', soccorsoVisible);
    await page.goBack({ waitUntil: 'networkidle' });
  }

  // 9. Test Pubblicità
  const pubblicitaTab = page.locator('.writing-mode-vertical-rl').filter({ hasText: 'Pubblicità' }).first();
  if (await pubblicitaTab.count() > 0) {
    await pubblicitaTab.click();
    await page.waitForTimeout(1500);
    const pubblicitaVisible = await page.locator('text=Pubblicità & Creazioni').isVisible();
    console.log('PubblicitaPage caricata:', pubblicitaVisible);
    await page.goBack({ waitUntil: 'networkidle' });
  }

  // 10. Test pagine a destra (Marketplace)
  const marketplaceTab = page.locator('.writing-mode-vertical-rl').filter({ hasText: 'Marketplace' }).first();
  if (await marketplaceTab.count() > 0) {
    await marketplaceTab.click();
    await page.waitForTimeout(1500);
    const marketplaceVisible = await page.locator('text=Marketplace Interno').isVisible();
    console.log('MarketplacePage caricata:', marketplaceVisible);
  }

  console.error('TUTTI GLI ERRORI CONSOLE:', JSON.stringify(errors, null, 2));

  await browser.close();
  process.exit(reactErrors.length > 0 ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
