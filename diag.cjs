const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await page.goto('http://localhost:5199', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  const box = await page.locator('.overflow-x-auto.no-scrollbar.touch-pan-x.snap-x.snap-mandatory').boundingBox();
  const client = await page.context().newCDPSession(page);
  const startX = box.x + box.width * 0.15;
  const endX = box.x + box.width * 0.85;
  const y = box.y + box.height * 0.5;
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ touchIdentifier: 1, x: startX, y, radiusX: 10, radiusY: 10, force: 1.0 }], modifierKeys: 0 });
  for (let i = 1; i <= 12; i++) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ touchIdentifier: 1, x: startX + ((endX - startX) * i / 12), y, radiusX: 10, radiusY: 10, force: 1.0 }], modifierKeys: 0 });
    await new Promise(r => setTimeout(r, 8));
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ touchIdentifier: 1, x: endX, y, radiusX: 10, radiusY: 10, force: 0 }], modifierKeys: 0 });
  await client.detach();
  await page.waitForTimeout(1000);
  const after = await page.evaluate(() => {
    const c = document.querySelector('.overflow-x-auto.no-scrollbar.touch-pan-x.snap-x.snap-mandatory');
    const active = document.querySelector('.pointer-events-auto[data-page-index]');
    return { scrollLeft: c.scrollLeft, clientWidth: c.clientWidth, activeIndex: active ? parseInt(active.dataset.pageIndex, 10) : -1 };
  });
  console.log('AFTER SWIPE:', JSON.stringify(after));
  await browser.close();
})();
