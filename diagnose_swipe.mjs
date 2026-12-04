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
        if (res.ok) {
          resolve();
          return;
        }
      } catch {}
      attempts++;
      if (attempts >= maxAttempts) {
        reject(new Error('Server not ready'));
        return;
      }
      setTimeout(tryConnect, 500);
    };
    tryConnect();
  });
}

function startServer() {
  return new Promise((resolve, reject) => {
    const server = spawn('npx', ['serve', 'dist', '-l', String(PORT)], {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    waitForServer(PORT).then(() => resolve(server)).catch(err => { server.kill(); reject(err); });
  });
}

async function runDiagnostics() {
  const server = await startServer();
  console.log('✅ Server started on port', PORT);

  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader']
  });

  const context = await browser.newContext({ hasTouch: true });
  const page = await context.newPage();

  const logs = [];
  page.on('console', msg => logs.push({ type: msg.type(), text: msg.text() }));
  page.on('pageerror', err => logs.push({ type: 'pageerror', text: err.message, stack: err.stack }));

  // Inietta logger per touch events e scroll
  await page.addInitScript(() => {
    window.__DIAG = {
      touchEvents: [],
      scrollEvents: [],
      pageIndexChanges: [],
      elementsAtPoint: []
    };

    // Logger touch events su window
    ['touchstart', 'touchmove', 'touchend'].forEach(type => {
      window.addEventListener(type, (e) => {
        const touches = Array.from(e.touches || e.changedTouches || []).map(t => ({
          clientX: t.clientX,
          clientY: t.clientY,
          target: t.target?.tagName + (t.target?.id ? '#' + t.target.id : '') + (t.target?.className ? '.' + t.target.className.split(' ')[0] : '')
        }));
        window.__DIAG.touchEvents.push({
          type,
          time: performance.now(),
          touches,
          target: e.target?.tagName + (e.target?.id ? '#' + e.target.id : '') + (e.target?.className ? '.' + e.target.className.split(' ')[0] : '')
        });
      }, { passive: true, capture: true });
    });

    // Logger scroll sul container carosello
    const checkCarousel = () => {
      const container = document.querySelector('.overflow-x-auto.snap-x.snap-mandatory');
      if (container) {
        container.addEventListener('scroll', (e) => {
          window.__DIAG.scrollEvents.push({
            time: performance.now(),
            scrollLeft: container.scrollLeft,
            scrollWidth: container.scrollWidth,
            clientWidth: container.clientWidth,
            scrollTop: container.scrollTop
          });
        }, { passive: true });
        return true;
      }
      return false;
    };
    if (!checkCarousel()) {
      setTimeout(checkCarousel, 100);
    }

    // Monitor currentPageIndex via classe active
    const observer = new MutationObserver(() => {
      const active = document.querySelector('.pointer-events-auto[data-page-index]');
      if (active) {
        window.__DIAG.pageIndexChanges.push({
          time: performance.now(),
          index: parseInt(active.dataset.pageIndex, 10),
          scrollLeft: document.querySelector('.overflow-x-auto.snap-x.snap-mandatory')?.scrollLeft || 0
        });
      }
    });
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });

  // Naviga alla home
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForTimeout(2000);

  // Diagnostica 1: Stato iniziale
  console.log('\n=== DIAGNOSTICA 1: STATO INIZIALE ===');
  const initialState = await page.evaluate(() => {
    const container = document.querySelector('.overflow-x-auto.snap-x.snap-mandatory');
    const active = document.querySelector('.pointer-events-auto[data-page-index]');
    const pages = document.querySelectorAll('[data-page-index]');
    const verticalLevel = document.querySelector('[data-vertical-level]')?.dataset.verticalLevel || '0';
    const canvas = document.querySelector('canvas');
    const overlays = document.querySelectorAll('div.absolute.inset-0[style*="z-"], div.absolute.inset-0[class*="z-"]');
    
    return {
      container: container ? {
        scrollLeft: container.scrollLeft,
        scrollWidth: container.scrollWidth,
        clientWidth: container.clientWidth,
        children: container.children.length,
        className: container.className
      } : null,
      activePage: active ? { index: parseInt(active.dataset.pageIndex, 10), className: active.className } : null,
      allPages: Array.from(pages).map(p => ({
        index: parseInt(p.dataset.pageIndex, 10),
        className: p.className,
        visible: p.offsetWidth > 0 && p.offsetHeight > 0
      })),
      verticalLevel,
      canvas: canvas ? { width: canvas.width, height: canvas.height, style: canvas.style.cssText.substring(0, 200) } : null,
      overlays: Array.from(overlays).map(o => ({ className: o.className, style: o.style.cssText.substring(0, 200) })).slice(0, 5)
    };
  });
  console.log(JSON.stringify(initialState, null, 2));

  // Diagnostica 2: Elemento sotto il dito al centro
  console.log('\n=== DIAGNOSTICA 2: ELEMENTO AL CENTRO ===');
  const centerElement = await page.evaluate(() => {
    const x = window.innerWidth / 2;
    const y = window.innerHeight / 2;
    const el = document.elementFromPoint(x, y);
    const path = [];
    let current = el;
    while (current && current !== document.body) {
      path.push(current.tagName + (current.id ? '#' + current.id : '') + (current.className ? '.' + current.className.split(' ')[0] : ''));
      current = current.parentElement;
    }
    return { x, y, element: el?.tagName, id: el?.id, className: el?.className, path: path.slice(0, 10) };
  });
  console.log(JSON.stringify(centerElement, null, 2));

  // Diagnostica 3: Swipe orizzontale CDP e monitoraggio
  console.log('\n=== DIAGNOSTICA 3: SWIPE ORIZZONTALE CDP (mobile) ===');
  const cdp = await page.context().newCDPSession(page);
  const box = await page.locator('.overflow-x-auto.snap-x.snap-mandatory').boundingBox();
  console.log('Container box:', box);

  if (box) {
    const startX = box.x + box.width * 0.8;
    const endX = box.x + box.width * 0.2;
    const y = box.y + box.height * 0.5;

    // Prima dello swipe
    const before = await page.evaluate(() => ({
      scrollLeft: document.querySelector('.overflow-x-auto.snap-x.snap-mandatory')?.scrollLeft,
      activeIndex: document.querySelector('.pointer-events-auto[data-page-index]')?.dataset.pageIndex,
      diag: window.__DIAG
    }));
    console.log('PRIMA:', JSON.stringify(before, null, 2));

    // Touch sequence
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ touchIdentifier: 1, x: startX, y, radiusX: 10, radiusY: 10, force: 1.0 }],
      modifierKeys: 0
    });

    for (let i = 1; i <= 10; i++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ touchIdentifier: 1, x: startX + ((endX - startX) * i / 10), y, radiusX: 10, radiusY: 10, force: 1.0 }],
        modifierKeys: 0
      });
      await new Promise(r => setTimeout(r, 10));
    }

    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [{ touchIdentifier: 1, x: endX, y, radiusX: 10, radiusY: 10, force: 0 }],
      modifierKeys: 0
    });

    await cdp.detach();
    await page.waitForTimeout(1000);

    // Dopo swipe
    const after = await page.evaluate(() => ({
      scrollLeft: document.querySelector('.overflow-x-auto.snap-x.snap-mandatory')?.scrollLeft,
      activeIndex: document.querySelector('.pointer-events-auto[data-page-index]')?.dataset.pageIndex,
      scrollEvents: window.__DIAG.scrollEvents.slice(-5),
      touchEvents: window.__DIAG.touchEvents.slice(-5),
      pageIndexChanges: window.__DIAG.pageIndexChanges.slice(-5)
    }));
    console.log('DOPO:', JSON.stringify(after, null, 2));
  }

  // Diagnostica 4: Test con verticalLevel = 1 (swipe up)
  console.log('\n=== DIAGNOSTICA 4: SWIPE VERTICALE SU (livello 1) ===');
  const cdp2 = await page.context().newCDPSession(page);
  const box2 = await page.locator('.overflow-x-auto.snap-x.snap-mandatory').boundingBox();
  
  if (box2) {
    const cx = box2.x + box2.width / 2;
    const cy = box2.y + box2.height / 2;
    const startY = cy + 200;
    const endY = cy - 200;

    await cdp2.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ touchIdentifier: 1, x: cx, y: startY, radiusX: 10, radiusY: 10, force: 1.0 }],
      modifierKeys: 0
    });

    for (let i = 1; i <= 10; i++) {
      await cdp2.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ touchIdentifier: 1, x: cx, y: startY + ((endY - startY) * i / 10), radiusX: 10, radiusY: 10, force: 1.0 }],
        modifierKeys: 0
      });
      await new Promise(r => setTimeout(r, 10));
    }

    await cdp2.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [{ touchIdentifier: 1, x: cx, y: endY, radiusX: 10, radiusY: 10, force: 0 }],
      modifierKeys: 0
    });

    await cdp2.detach();
    await page.waitForTimeout(1500);

    const afterVertical = await page.evaluate(() => ({
      verticalLevel: document.querySelector('[data-vertical-level]')?.dataset.verticalLevel,
      activePage: document.querySelector('.pointer-events-auto[data-page-index]')?.dataset.pageIndex,
      level1Mounted: document.querySelector('[data-vertical-level="1"]') !== null,
      level1Visible: document.querySelector('[data-vertical-level="1"]')?.classList.contains('pointer-events-auto') || false,
      canvas: document.querySelector('canvas') ? 'present' : 'none',
      overlays: Array.from(document.querySelectorAll('div.absolute.inset-0[class*="z-"]')).map(o => o.className).slice(0, 5)
    }));
    console.log('DOPO SWIPE UP:', JSON.stringify(afterVertical, null, 2));
  }

  // Diagnostica 5: Listener registrati
  console.log('\n=== DIAGNOSTICA 5: LISTENER TOUCH SU WINDOW ===');
  const listeners = await page.evaluate(() => {
    // Non possiamo ispezionare direttamente i listener, ma possiamo vedere se handleTouchStart/End sono definiti
    return {
      hasTouchStart: typeof window.handleTouchStart === 'function',
      hasTouchMove: typeof window.handleTouchMove === 'function',
      hasTouchEnd: typeof window.handleTouchEnd === 'function'
    };
  });
  console.log(JSON.stringify(listeners, null, 2));

  // Cleanup
  await page.close();
  await context.close();
  await browser.close();
  server.kill();

  console.log('\n=== DIAGNOSI COMPLETATA ===');
}

runDiagnostics().catch(err => {
  console.error('❌ Errore:', err);
  process.exit(1);
});