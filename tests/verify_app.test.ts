import { test, expect } from '@playwright/test';

test('app opens correctly with no React errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));

  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });

  // Globo presente
  await expect(page.locator('text=HAVE2WANT PLUS')).toBeVisible();

  // Nessun errore console (React #321, ReferenceError, ecc.)
  const reactErrors = errors.filter(e => e.includes('321') || e.includes('ReferenceError') || e.includes('Invalid Hook'));
  expect(reactErrors).toEqual([]);

  // Verifica che le pagine principali non vadano in crash navigando
  // Clicca sulle linguette laterali (left edge tabs)
  const leftTabs = page.locator('.writing-mode-vertical-rl');
  const count = await leftTabs.count();
  console.log('Linguette laterali trovate:', count);

  // Tenta di navigare verso sinistra (ChatPage accanto a Home)
  const chatTab = page.locator('text=Chat & Videochat').first();
  if (await chatTab.count() > 0) {
    await chatTab.click();
    await page.waitForTimeout(1000);
    await expect(page.locator('text=Chat & Videochat')).toBeVisible();
  }

  // Torna a Home
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });

  // Verifica che le linguette verticali siano visibili
  const mappaTab = page.locator('text=Mappa');
  if (await mappaTab.count() > 0) {
    await mappaTab.first().click();
    await page.waitForTimeout(1000);
  }

  console.error('ERRORI CONSOLE:', JSON.stringify(errors, null, 2));
  expect(errors.filter(e => e.includes('321') || e.includes('Invalid Hook'))).toEqual([]);
});
