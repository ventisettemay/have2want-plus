const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('http://localhost:4173/', { timeout: 30000 });
  await page.waitForTimeout(3500);

  const scrollState = () => page.evaluate(() => {
    const c = document.querySelector('.overflow-x-auto.touch-pan-x');
    const w = window.innerWidth;
    return { scrollLeft: Math.round(c.scrollLeft), index: Math.round(c.scrollLeft / w), pageWidth: w };
  });

  const st0 = await scrollState();
  console.log('START:', JSON.stringify(st0));

  // Quanti bottoni hanno testo "Mappa 3D" e "Meteo Live"?
  const cntMappa = await page.locator('button:has-text("Mappa 3D")').count();
  const cntMeteo = await page.locator('button:has-text("Meteo Live")').count();
  const cntHome = await page.locator('button:has-text("HOME")').count();
  console.log('COUNTS: Mappa3D_btn=' + cntMappa + ' MeteoLive_btn=' + cntMeteo + ' HOME_btn=' + cntHome);

  // Click destro "Mappa 3D" (Home -> indice 7 atteso)
  await page.locator('button:has-text("Mappa 3D")').first().click({ force: true, timeout: 8000 });
  await page.waitForTimeout(1200);
  const st1 = await scrollState();
  console.log('AFTER_CLICK_MAPPA3D:', JSON.stringify(st1));

  // Click sinistro "HOME" (Mappa -> indice 6 atteso)
  await page.locator('button:has-text("HOME")').first().click({ force: true, timeout: 8000 });
  await page.waitForTimeout(1200);
  const st2 = await scrollState();
  console.log('AFTER_CLICK_HOME:', JSON.stringify(st2));

  // Click sinistro "Meteo Live" (Home -> indice 0 atteso)
  await page.locator('button:has-text("Meteo Live")').first().click({ force: true, timeout: 8000 });
  await page.waitForTimeout(1200);
  const st3 = await scrollState();
  console.log('AFTER_CLICK_METEOLIVE:', JSON.stringify(st3));

  console.log('PAGE_ERRORS:', JSON.stringify(errors));
  await browser.close();
})();
