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
    window.__DIAG = { touchEvents: [], scrollEvents: [], pageIndexChanges: [] };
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
          window.__DIAG.scrollEvents.push({ time: performance.now(), scrollLeft: container.scrollLeft });
        }, { passive: true });
        return true;
      }
      return false;
    };
    if (!checkCarousel()) setTimeout(checkCarousel, 100);
    const observer = new MutationObserver(() => {
      const active = document.querySelector('.pointer-events-auto[data-page-index]');
      if (active) window.__DIAG.pageIndexChanges.push({ time: performance.now(), index: parseInt(active.dataset.pageIndex, 10) });
    });
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });

  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForTimeout(2000);

  // Helper: swipe CDP
  async function swipeCDP(page, fromX, fromY, toX, toY) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ touchIdentifier: 1, x: fromX, y: fromY, radiusX: 10, radiusY: 10, force: 1.0 }], modifierKeys: 0 });
    for (let i = 1; i <= 10; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ touchIdentifier: 1, x: fromX + ((toX - fromX) * i / 10), y: fromY + ((toY - fromY) * i / 10), radiusX: 10, radiusY: 10, force: 1.0 }], modifierKeys: 0 });
      await new Promise(r => setTimeout(r, 10));
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ touchIdentifier: 1, x: toX, y: toY, radiusX: 10, radiusY: 10, force: 0 }], modifierKeys: 0 });
    await cdp.detach();
  }

  // Helper: get state
  async function getState(page) {
    return page.evaluate(() => ({
      scrollLeft: document.querySelector('.overflow-x-auto.snap-x.snap-mandatory')?.scrollLeft,
      activeIndex: document.querySelector('.pointer-events-auto[data-page-index]')?.dataset.pageIndex,
      verticalLevel: document.querySelector('[data-vertical-level]')?.dataset.verticalLevel,
      level1: document.querySelector('[data-vertical-level="1"]') ? 'mounted' : 'not-mounted',
      level2: document.querySelector('[data-vertical-level="2"]') ? 'mounted' : 'not-mounted',
      level3: document.querySelector('[data-vertical-level="3"]') ? 'mounted' : 'not-mounted',
      canvas: document.querySelector('canvas') ? 'present' : 'none',
      touchEvents: window.__DIAG.touchEvents.slice(-10).map(e => ({ type: e.type, target: e.target })),
      scrollEvents: window.__DIAG.scrollEvents.slice(-5),
      pageIndexChanges: window.__DIAG.pageIndexChanges.slice(-5)
    }));
  }

  console.log('=== INITIAL STATE ===');
  console.log(JSON.stringify(await getState(page), null, 2));

  // Test 1: Horizontal swipe at verticalLevel=0
  console.log('\n=== TEST 1: HORIZONTAL SWIPE LEFT (5→6) ===');
  const box = await page.locator('.overflow-x-auto.snap-x.snap-mandatory').boundingBox();
  await swipeCDP(page, box.x + box.width * 0.8, box.y + box.height * 0.5, box.x + box.width * 0.2, box.y + box.height * 0.5);
  await page.waitForTimeout(800);
  console.log(JSON.stringify(await getState(page), null, 2));

  // Test 2: Horizontal swipe LEFT again (6→7)
  console.log('\n=== TEST 2: HORIZONTAL SWIPE LEFT (6→7) ===');
  await swipeCDP(page, box.x + box.width * 0.8, box.y + box.height * 0.5, box.x + box.width * 0.2, box.y + box.height * 0.5);
  await page.waitForTimeout(800);
  console.log(JSON.stringify(await getState(page), null, 2));

  // Test 3: Horizontal swipe RIGHT (7→6)
  console.log('\n=== TEST 3: HORIZONTAL SWIPE RIGHT (7→6) ===');
  await swipeCDP(page, box.x + box.width * 0.2, box.y + box.height * 0.5, box.x + box.width * 0.8, box.y + box.height * 0.5);
  await page.waitForTimeout(800);
  console.log(JSON.stringify(await getState(page), null, 2));

  // Test 4: Vertical swipe UP to trigger level 1
  console.log('\n=== TEST 4: VERTICAL SWIPE UP (level 0→1) ===');
  await swipeCDP(page, box.x + box.width * 0.5, box.y + box.height * 0.8, box.x + box.width * 0.5, box.y + box.height * 0.2);
  await page.waitForTimeout(1500);
  console.log(JSON.stringify(await getState(page), null, 2));

  // Test 5: At level 1, try horizontal swipe
  console.log('\n=== TEST 5: HORIZONTAL SWIPE AT LEVEL 1 ===');
  await swipeCDP(page, box.x + box.width * 0.8, box.y + box.height * 0.5, box.x + box.width * 0.2, box.y + box.height * 0.5);
  await page.waitForTimeout(800);
  console.log(JSON.stringify(await getState(page), null, 2));

  // Test 6: Vertical swipe UP to level 2
  console.log('\n=== TEST 6: VERTICAL SWIPE UP (level 1→2) ===');
  await swipeCDP(page, box.x + box.width * 0.5, box.y + box.height * 0.8, box.x + box.width * 0.5, box.y + box.height * 0.2);
  await page.waitForTimeout(1500);
  console.log(JSON.stringify(await getState(page), null, 2));

  // Test 7: Vertical swipe UP to level 3
  console.log('\n=== TEST 7: VERTICAL SWIPE UP (level 2→3) ===');
  await swipeCDP(page, box.x + box.width * 0.5, box.y + box.height * 0.8, box.x + box.width * 0.5, box.y + box.height * 0.2);
  await page.waitForTimeout(1500);
  console.log(JSON.stringify(await getState(page), null, 2));

  // Test 8: Vertical swipe DOWN back to 0
  console.log('\n=== TEST 8: VERTICAL SWIPE DOWN (level 3→0) ===');
  await swipeCDP(page, box.x + box.width * 0.5, box.y + box.height * 0.2, box.x + box.width * 0.5, box.y + box.height * 0.8);
  await page.waitForTimeout(1500);
  console.log(JSON.stringify(await getState(page), null, 2));

  // Check element at center at different levels
  console.log('\n=== ELEMENT AT CENTER ===');
  const center = await page.evaluate(() => {
    const x = window.innerWidth / 2, y = window.innerHeight / 2;
    const el = document.elementFromPoint(x, y);
    const path = [];
    let cur = el;
    while (cur && cur !== document.body) { path.push(cur.tagName + (cur.className ? '.' + cur.className.split(' ')[0] : '')); cur = cur.parentElement; }
    return { tag: el?.tagName, class: el?.className, path: path.slice(0, 8) };
  });
  console.log(JSON.stringify(center, null, 2));

  await page.close();
  await context.close();
  await browser.close();
  server.kill();
}

runDiagnostics().catch(err => { console.error(err); process.exit(1); });