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
    window.__DIAG = { touchTargets: [] };
    ['touchstart', 'touchmove', 'touchend'].forEach(type => {
      window.addEventListener(type, (e) => {
        const touches = Array.from(e.touches || e.changedTouches || []).map(t => ({ clientX: t.clientX, clientY: t.clientY }));
        window.__DIAG.touchTargets.push({ type, time: performance.now(), target: e.target?.tagName + (e.target?.className ? '.' + e.target.className.split(' ')[0] : ''), touches });
      }, { passive: true, capture: true });
    });
  });

  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForTimeout(2000);

  async function getState(page) {
    return page.evaluate(() => {
      const containers = document.querySelectorAll('[data-vertical-level]');
      const canvases = document.querySelectorAll('canvas');
      
      return {
        verticalLevel: document.querySelector('[data-vertical-level]')?.dataset.verticalLevel || '0',
        containers: Array.from(containers).map(c => ({
          verticalLevel: c.dataset.verticalLevel,
          className: c.className.substring(0, 100),
          style: c.style.cssText.substring(0, 100),
          children: c.children.length
        })),
        canvases: Array.from(canvases).map(c => ({
          width: c.width,
          height: c.height,
          className: c.className,
          parent: c.parentElement?.className?.substring(0, 80)
        }))
      };
    });
  }

  async function swipeUp(page) {
    const box = await page.locator('.overflow-x-auto.snap-x.snap-mandatory').boundingBox();
    if (!box) return;
    const cdp = await page.context().newCDPSession(page);
    const cx = box.x + box.width * 0.5;
    const cy = box.y + box.height * 0.5;
    const startY = cy + 200;
    const endY = cy - 200;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ touchIdentifier: 1, x: cx, y: startY, radiusX: 10, radiusY: 10, force: 1.0 }], modifierKeys: 0 });
    for (let i = 1; i <= 10; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ touchIdentifier: 1, x: cx, y: startY + ((endY - startY) * i / 10), radiusX: 10, radiusY: 10, force: 1.0 }], modifierKeys: 0 });
      await new Promise(r => setTimeout(r, 10));
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ touchIdentifier: 1, x: cx, y: endY, radiusX: 10, radiusY: 10, force: 0 }], modifierKeys: 0 });
    await cdp.detach();
    await page.waitForTimeout(1500);
  }

  async function swipeDown(page) {
    const box = await page.locator('.overflow-x-auto.snap-x.snap-mandatory').boundingBox();
    if (!box) return;
    const cdp = await page.context().newCDPSession(page);
    const cx = box.x + box.width * 0.5;
    const cy = box.y + box.height * 0.5;
    const startY = cy - 200;
    const endY = cy + 200;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ touchIdentifier: 1, x: cx, y: startY, radiusX: 10, radiusY: 10, force: 1.0 }], modifierKeys: 0 });
    for (let i = 1; i <= 10; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ touchIdentifier: 1, x: cx, y: startY + ((endY - startY) * i / 10), radiusX: 10, radiusY: 10, force: 1.0 }], modifierKeys: 0 });
      await new Promise(r => setTimeout(r, 10));
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ touchIdentifier: 1, x: cx, y: endY, radiusX: 10, radiusY: 10, force: 0 }], modifierKeys: 0 });
    await cdp.detach();
    await page.waitForTimeout(1500);
  }

  async function checkTouchTarget(page) {
    return page.evaluate(() => {
      const x = window.innerWidth / 2;
      const y = window.innerHeight / 2;
      const el = document.elementFromPoint(x, y);
      const path = [];
      let cur = el;
      while (cur && cur !== document.body) { path.push(cur.tagName + (cur.className ? '.' + cur.className.split(' ')[0] : '')); cur = cur.parentElement; }
      return { tag: el?.tagName, class: el?.className?.substring(0, 80), path: path.slice(0, 8) };
    });
  }

  // Test livello 0 (Home)
  console.log('\n=== LIVELLO 0 (HOME) ===');
  console.log(JSON.stringify(await getState(page), null, 2));
  console.log('Touch target centro:', JSON.stringify(await checkTouchTarget(page), null, 2));

  // Livello 1
  console.log('\n=== SWIPE UP → LIVELLO 1 ===');
  await swipeUp(page);
  console.log(JSON.stringify(await getState(page), null, 2));
  console.log('Touch target centro:', JSON.stringify(await checkTouchTarget(page), null, 2));

  // Livello 2
  console.log('\n=== SWIPE UP → LIVELLO 2 ===');
  await swipeUp(page);
  console.log(JSON.stringify(await getState(page), null, 2));
  console.log('Touch target centro:', JSON.stringify(await checkTouchTarget(page), null, 2));

  // Livello 3
  console.log('\n=== SWIPE UP → LIVELLO 3 ===');
  await swipeUp(page);
  console.log(JSON.stringify(await getState(page), null, 2));
  console.log('Touch target centro:', JSON.stringify(await checkTouchTarget(page), null, 2));

  // Torna giù
  console.log('\n=== SWIPE DOWN → LIVELLO 2 ===');
  await swipeDown(page);
  console.log(JSON.stringify(await getState(page), null, 2));

  console.log('\n=== SWIPE DOWN → LIVELLO 1 ===');
  await swipeDown(page);
  console.log(JSON.stringify(await getState(page), null, 2));

  console.log('\n=== SWIPE DOWN → LIVELLO 0 ===');
  await swipeDown(page);
  console.log(JSON.stringify(await getState(page), null, 2));

  await page.close();
  await context.close();
  await browser.close();
  server.kill();
}

runDiagnostics().catch(err => { console.error(err); process.exit(1); });