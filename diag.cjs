const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await page.goto('http://localhost:5199', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  const box = await page.locator('.overflow-x-auto.no-scrollbar.touch-pan-x.snap-x.snap-mandatory').boundingBox();
  const y = box.y + box.height * 0.5;
  const leftX = box.x + box.width * 0.15;
  const rightX = box.x + box.width * 0.85;

  async function swipe(fromX, toX) {
    const client = await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ touchIdentifier: 1, x: fromX, y, radiusX: 10, radiusY: 10, force: 1.0 }], modifierKeys: 0 });
    for (let i = 1; i <= 12; i++) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ touchIdentifier: 1, x: fromX + ((toX - fromX) * i / 12), y, radiusX: 10, radiusY: 10, force: 1.0 }], modifierKeys: 0 });
      await new Promise(r => setTimeout(r, 8));
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ touchIdentifier: 1, x: toX, y, radiusX: 10, radiusY: 10, force: 0 }], modifierKeys: 0 });
    await client.detach();
    await page.waitForTimeout(800);
  }

  // reset to 5
  await page.evaluate(() => { const c = document.querySelector('.overflow-x-auto.no-scrollbar.touch-pan-x.snap-x.snap-mandatory'); c.scrollLeft = 5 * c.clientWidth; });
  await page.waitForTimeout(500);

  const seq = [6,7,8,9,10,9,8,7,6,5,4,3,2,1,2,3,4,5];
  for (const target of seq) {
    const before = await page.evaluate(() => { const a = document.querySelector('.pointer-events-auto[data-page-index]'); return a ? parseInt(a.dataset.pageIndex,10) : -1; });
    if (target > before) await swipe(rightX, leftX); // advance
    else await swipe(leftX, rightX); // go back
    const after = await page.evaluate(() => { const a = document.querySelector('.pointer-events-auto[data-page-index]'); return a ? parseInt(a.dataset.pageIndex,10) : -1; });
    console.log(`target=${target} before=${before} after=${after} ${after===target?'OK':'FAIL'}`);
  }
  await browser.close();
})();
