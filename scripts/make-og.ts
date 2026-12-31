// Renders public/og-image.png, the 1200x630 social preview, in the type and colour of the page itself.
// A shared link should look like the thing it opens. Run: npx tsx scripts/make-og.ts
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

// The page serves its own fonts, so the card embeds the same files rather than asking for a web font.
const font = (file: string): string =>
  `url(data:font/woff2;base64,${readFileSync('src/fonts/' + file).toString('base64')}) format('woff2')`;

const hexagon = readFileSync('public/favicon.svg', 'utf8')
  .replace(/<style>.*?<\/style>/s, '')          // the card is light, so the mark takes one ink colour
  .replace('stroke-width', 'stroke="#10141b" stroke-width');

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: "EB Garamond"; src: ${font('ebgaramond-normal-400_700.woff2')}; font-weight: 400 700; }
@font-face { font-family: "Plex Mono"; src: ${font('plexmono-normal-400.woff2')}; font-weight: 400; }
html, body { margin: 0; height: 100%; }
body { box-sizing: border-box; display: flex; flex-direction: column; justify-content: center;
  padding: 0 96px; background: #f2f4f7; color: #10141b; font-family: "EB Garamond", serif; }
.mark { width: 68px; height: 68px; display: block; margin-bottom: 26px; }
h1 { margin: 0; font-size: 108px; font-weight: 600; letter-spacing: -0.022em; line-height: 1; }
hr { width: 100%; margin: 38px 0; border: 0; border-top: 2px solid #10141b; }
p { margin: 0; max-width: 20ch; font-family: "Plex Mono", monospace; font-size: 30px; line-height: 1.5;
  letter-spacing: 0.01em; color: #434a56; }
</style><body>${hexagon.replace('<svg', '<svg class="mark"')}<h1>Chemical Babel</h1><hr>
<p>1,267,650,600,228,229,401,496,703,205,376 molecule strings. One shelf each.</p>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, colorScheme: 'light' });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'public/og-image.png' });
await browser.close();
