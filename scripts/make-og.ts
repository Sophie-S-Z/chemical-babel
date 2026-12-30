// Renders public/og-image.png, the 1200x630 social preview. Run: npx tsx scripts/make-og.ts
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const hexagon = readFileSync('public/favicon.svg', 'utf8');
const html = `<!doctype html><meta charset="utf-8"><style>
html, body { margin: 0; height: 100%; }
body { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 40px;
  background: #ffffff; color: #111111; text-align: center;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
svg { width: 240px; height: 240px; }
h1 { margin: 0; font-size: 96px; font-weight: 700; letter-spacing: -0.02em; line-height: 1; }
p { margin: 0; font-size: 48px; line-height: 1; }
</style><body>${hexagon}<h1>Chemical Babel</h1><p>2^100 molecule strings. One shelf each.</p>`;

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 1,
  colorScheme: 'light',
});
await page.setContent(html);
await page.screenshot({ path: 'public/og-image.png' });
await browser.close();
