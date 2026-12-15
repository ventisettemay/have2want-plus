import { test, expect } from 'vitest';

// Playwright è una dipendenza opzionale di QA manuale: se non è installata lo smoke test viene saltato.
let chromium: typeof import('playwright').chromium | null = null;
try {
  ({ chromium } = await import('playwright'));
} catch {
  chromium = null;
}

test('app opens correctly with no React errors', { timeout: 30000 }, async (ctx) => {
  if (!chromium) {
    ctx.skip();
    return;
  }
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });

  // Globo presente
  const hasTitle = await page.locator('text=HAVE2WANT PLUS').isVisible();
  expect(hasTitle).toBe(true);

  // Nessun errore console (React #321, ReferenceError, ecc.)
  const reactErrors = errors.filter((e) => e.includes('321') || e.includes('ReferenceError') || e.includes('Invalid Hook'));
  expect(reactErrors).toEqual([]);

  await browser.close();
});
