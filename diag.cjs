const { chromium } = require('playwright');
// TODO: collegamento client/wallet da definire
// `document`/`window` esistono solo nel contesto browser (Playwright page.evaluate):
// binding server-safe per soddisfare il guard no-undef senza alterare l'esecuzione nel browser.
const document = (typeof globalThis !== 'undefined' && globalThis.document) ? globalThis.document : undefined;
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await page.goto('http://localhost:5199', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  // TEST 1: programmatic scroll 390->0
  await page.evaluate(() => { const c = document.querySelector('.overflow-x-auto.no-scrollbar.touch-pan-x.snap-x.snap-mandatory'); c.scrollLeft = 390; });
  await page.waitForTimeout(200);
  await page.evaluate(() => { const c = document.querySelector('.overflow-x-auto.no-scrollbar.touch-pan-x.snap-x.snap-mandatory'); c.scrollLeft = 0; });
  await page.waitForTimeout(500);
  const t1 = await page.evaluate(() => { const c = document.querySelector('.overflow-x-auto.no-scrollbar.touch-pan-x.snap-x.snap-mandatory'); const a = document.querySelector('.pointer-events-auto[data-page-index]'); return { scrollLeft: c.scrollLeft, activeIndex: a ? parseInt(a.dataset.pageIndex,10) : -1 }; });
  console.log('TEST1 (scrollLeft 390->0):', JSON.stringify(t1));

  // TEST 2: scrollend event support
  const scrollendSupported = await page.evaluate(() => 'onscrollend' in document.createElement('div'));
  console.log('TEST2 scrollend supported:', scrollendSupported);

  // TEST 3: CDP swipe from page 1 to 0
  await page.evaluate(() => { const c = document.querySelector('.overflow-x-auto.no-scrollbar.touch-pan-x.snap-x.snap-mandatory'); c.scrollLeft = 390; });
  await page.waitForTimeout(500);
  const box = await page.locator('.overflow-x-auto.no-scrollbar.touch-pan-x.snap-x.snap-mandatory').boundingBox();
  const y = box.y + box.height * 0.5;
  const leftX = box.x + box.width * 0.15;
  const rightX = box.x + box.width * 0.85;
  const client = await page.context().newCDPSession(page);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ touchIdentifier: 1, x: leftX, y, radiusX: 10, radiusY: 10, force: 1.0 }], modifierKeys: 0 });
  for (let i = 1; i <= 12; i++) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ touchIdentifier: 1, x: leftX + ((rightX - leftX) * i / 12), y, radiusX: 10, radiusY: 10, force: 1.0 }], modifierKeys: 0 });
    await new Promise(r => setTimeout(r, 8));
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ touchIdentifier: 1, x: rightX, y, radiusX: 10, radiusY: 10, force: 0 }], modifierKeys: 0 });
  await client.detach();
  await page.waitForTimeout(1000);
  const t3 = await page.evaluate(() => { const c = document.querySelector('.overflow-x-auto.no-scrollbar.touch-pan-x.snap-x.snap-mandatory'); const a = document.querySelector('.pointer-events-auto[data-page-index]'); return { scrollLeft: c.scrollLeft, activeIndex: a ? parseInt(a.dataset.pageIndex,10) : -1 }; });
  console.log('TEST3 (CDP swipe 1->0):', JSON.stringify(t3));

  await browser.close();
})();
