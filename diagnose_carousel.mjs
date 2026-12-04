import { chromium } from 'playwright';
import { spawn } from 'child_process';

const PORT = 5199;
const ROOT = '/workspace/app';

function waitForServer(port, maxAttempts = 30) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const tryConnect = async () => {
      try {
        const res = await fetch(`http://localhost:${port}/`, { method: 'HEAD', signal: AbortSignal.timeout(1000) });
        if (res.ok) { resolve(); return; }
      } catch {}
      attempts++;
      if (attempts >= maxAttempts) { reject(new Error('Server not ready')); return; }
      setTimeout(tryConnect, 500);
    };
    tryConnect();
  });
}

function startServer() {
  return new Promise((resolve, reject) => {
    const server = spawn('npx', ['serve', 'dist', '-l', String(PORT)], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    waitForServer(PORT).then(() => resolve(server)).catch(err => { server.kill(); reject(err); });
  });
}

async function runDiagnostics() {
  const server = await startServer();
  console.log('✅ Server started');

  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader'] });
  const context = await browser.newContext({ hasTouch: true });
  const page = await context.newPage();

  await page.addInitScript(() => {
    window.__DIAG = { scrollEvents: [], touchEvents: [] };
    ['touchstart', 'touchmove', 'touchend'].forEach(type => {
      window.addEventListener(type, (e) => {
        const touches = Array.from(e.touches || e.changedTouches || []).map(t => ({ clientX: t.clientX, clientY: t.clientY }));
        window.__DIAG.touchEvents.push({ type, time: performance.now(), touches, target: e.target?.tagName + (e.target?.className ? '.' + e.target.className.split(' ')[0] : '') });
      }, { passive: true, capture: true });
    });
    const checkCarousel = () => {
      const container = document.querySelector('.overflow-x-auto.snap-x.snap-mandatory');
      if (container) {
        container.addEventListener('scroll', (e) => {
          window.__DIAG.scrollEvents.push({ time: performance.now(), scrollLeft: container.scrollLeft, scrollWidth: container.scrollWidth, clientWidth: container.clientWidth });
        }, { passive: true });
        return true;
      }
      return false;
    };
    if (!checkCarousel()) setTimeout(checkCarousel, 100);
  });

  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForTimeout(2000);

  // Check initial state
  const initial = await page.evaluate(() => {
    const container = document.querySelector('.overflow-x-auto.snap-x.snap-mandatory');
    const style = window.getComputedStyle(container);
    return {
      scrollLeft: container?.scrollLeft,
      scrollWidth: container?.scrollWidth,
      clientWidth: container?.clientWidth,
      touchAction: style.touchAction,
      overflowX: style.overflowX,
      scrollSnapType: style.scrollSnapType,
      className: container?.className
    };
  });
  console.log('=== INITIAL CAROUSEL STATE ===');
  console.log(JSON.stringify(initial, null, 2));

  // Try manual scroll via evaluate
  console.log('\n=== MANUAL SCROLL TEST ===');
  await page.evaluate(() => {
    const container = document.querySelector('.overflow-x-auto.snap-x.snap-mandatory');
    if (container) {
      console.log('Before scroll:', container.scrollLeft);
      container.scrollLeft = container.clientWidth; // scroll to page 1
      container.dispatchEvent(new Event('scroll', { bubbles: true }));
      console.log('After scroll:', container.scrollLeft);
    }
  });
  await page.waitForTimeout(500);
  
  const afterManual = await page.evaluate(() => {
    const container = document.querySelector('.overflow-x-auto.snap-x.snap-mandatory');
    const active = document.querySelector('.pointer-events-auto[data-page-index]');
    return {
      scrollLeft: container?.scrollLeft,
      activeIndex: active?.dataset.pageIndex,
      scrollEvents: window.__DIAG.scrollEvents.slice(-5)
    };
  });
  console.log('AFTER MANUAL SCROLL:', JSON.stringify(afterManual, null, 2));

  // Try CDP swipe
  console.log('\n=== CDP SWIPE TEST ===');
  const box = await page.locator('.overflow-x-auto.snap-x.snap-mandatory').boundingBox();
  if (box) {
    const cdp = await page.context().newCDPSession(page);
    const startX = box.x + box.width * 0.8;
    const endX = box.x + box.width * 0.2;
    const y = box.y + box.height * 0.5;

    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ touchIdentifier: 1, x: startX, y, radiusX: 10, radiusY: 10, force: 1.0 }], modifierKeys: 0 });
    for (let i = 1; i <= 10; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ touchIdentifier: 1, x: startX + ((endX - startX) * i / 10), y, radiusX: 10, radiusY: 10, force: 1.0 }], modifierKeys: 0 });
      await new Promise(r => setTimeout(r, 10));
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ touchIdentifier: 1, x: endX, y, radiusX: 10, radiusY: 10, force: 0 }], modifierKeys: 0 });
    await cdp.detach();
    await page.waitForTimeout(1000);
  }

  const afterCdp = await page.evaluate(() => {
    const container = document.querySelector('.overflow-x-auto.snap-x.snap-mandatory');
    const active = document.querySelector('.pointer-events-auto[data-page-index]');
    return {
      scrollLeft: container?.scrollLeft,
      activeIndex: active?.dataset.pageIndex,
      scrollEvents: window.__DIAG.scrollEvents.slice(-10),
      touchEvents: window.__DIAG.touchEvents.slice(-10).map(e => ({ type: e.type, target: e.target }))
    };
  });
  console.log('AFTER CDP SWIPE:', JSON.stringify(afterCdp, null, 2));

  await page.close();
  await browser.close();
  server.kill();
}

runDiagnostics().catch(err => { console.error(err); process.exit(1); });