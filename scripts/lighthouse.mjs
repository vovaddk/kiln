/**
 * Lighthouse for every page type, mobile and desktop, against the production build.
 *
 *   npm run build && npm run preview     # in one terminal
 *   npm run lighthouse                   # in another (or --url http://localhost:4173)
 *
 * Uses Playwright's bundled Chromium with a DevTools port, so no separate Chrome install is needed.
 * Writes .lighthouse/summary.json and prints a Markdown table for the README.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';

const args = process.argv.slice(2);
const i = args.indexOf('--url');
const BASE = (i >= 0 ? args[i + 1] : 'http://localhost:4173').replace(/\/$/, '');

const PAGES = [
  ['Home', '/'],
  ['Shop', '/shop/'],
  ['Product', '/product/morning-mug/'],
  ['Cart', '/cart/'],
  ['Checkout', '/checkout/'],
  ['Studio', '/about/'],
  ['404', '/404.html'],
];
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'];

const PORT = 9333;
const browser = await chromium.launch({ args: [`--remote-debugging-port=${PORT}`] });
const chrome = { port: PORT, kill: () => browser.close() };

const results = [];
try {
  for (const formFactor of ['mobile', 'desktop']) {
    for (const [name, path] of PAGES) {
      const runner = await lighthouse(
        BASE + path,
        { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: CATEGORIES },
        formFactor === 'desktop' ? desktopConfig : undefined,
      );
      const lhr = runner.lhr;
      const scores = Object.fromEntries(CATEGORIES.map((c) => [c, Math.round((lhr.categories[c]?.score ?? 0) * 100)]));
      const metrics = {
        lcp: Math.round(lhr.audits['largest-contentful-paint'].numericValue),
        cls: Number(lhr.audits['cumulative-layout-shift'].numericValue.toFixed(3)),
        tbt: Math.round(lhr.audits['total-blocking-time'].numericValue),
      };
      results.push({ name, path, formFactor, ...scores, ...metrics });
      console.log(formFactor.padEnd(8), name.padEnd(9), CATEGORIES.map((c) => `${c}:${scores[c]}`).join('  '), `LCP ${metrics.lcp}ms CLS ${metrics.cls}`);
      // Name the audits that cost points, so a regression is easy to chase.
      for (const c of CATEGORIES) {
        if (scores[c] === 100) continue;
        const failing = lhr.categories[c].auditRefs
          .map((r) => lhr.audits[r.id])
          .filter((a) => a.score !== null && a.score < 1 && a.scoreDisplayMode !== 'informative' && a.scoreDisplayMode !== 'notApplicable')
          .map((a) => `${a.id}(${a.score})`);
        if (failing.length) console.log('         ', c, '→', failing.slice(0, 6).join(', '));
      }
    }
  }
} finally {
  await chrome.kill();
}

await mkdir('.lighthouse', { recursive: true });
await writeFile('.lighthouse/summary.json', JSON.stringify(results, null, 2));

const row = (r) => `| ${r.name} | ${r.formFactor} | ${r.performance} | ${r.accessibility} | ${r['best-practices']} | ${r.seo} | ${(r.lcp / 1000).toFixed(1)} s | ${r.cls} |`;
console.log('\n| Page | Device | Performance | Accessibility | Best practices | SEO | LCP | CLS |');
console.log('| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |');
for (const r of results) console.log(row(r));

const min = Math.min(...results.flatMap((r) => CATEGORIES.map((c) => r[c])));
console.log(`\nLowest score across all pages and categories: ${min}`);
process.exitCode = min >= 95 ? 0 : 1;
