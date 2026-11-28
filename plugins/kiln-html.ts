import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';
import { getCategory, getGlaze, products } from '../src/data/catalog.ts';
import { renderStatic } from '../src/data/static-render.ts';

/**
 * A ~100-line stand-in for a static-site generator:
 *
 * 1. `<!-- @include header -->` pulls in `partials/header.html` (recursively).
 * 2. `%BASE%` becomes the configured base path, so plain `<a href>` links work
 *    on GitHub Pages under `/kiln/` and on 404.html served at any depth.
 * 3. `data-nav="shop"` gets `aria-current="page"` when the page's
 *    `<body data-page="shop">` matches, so the header needs no runtime JS.
 * 4. `<!-- @render hero-art -->` inlines build-time SVG from src/data/static-render.ts.
 * 5. One real HTML file per product (`/product/<slug>/index.html`) is emitted
 *    at build time with its own <title> and description, and the dev server
 *    rewrites those URLs to the product template.
 */

const ROOT = resolve(import.meta.dirname, '..');
const PARTIALS = resolve(ROOT, 'partials');
const INCLUDE = /<!--\s*@include\s+([\w-]+)\s*-->/g;
const RENDER = /<!--\s*@render\s+([\w-]+)\s*-->/g;

function includePartials(html: string, depth = 0): string {
  if (depth > 5) throw new Error('kiln-html: partial include depth exceeded');
  return html.replace(INCLUDE, (_, name: string) =>
    includePartials(readFileSync(resolve(PARTIALS, `${name}.html`), 'utf8'), depth + 1),
  );
}

function markCurrentNav(html: string): string {
  const page = /<body[^>]*data-page="([\w-]+)"/.exec(html)?.[1];
  if (!page) return html;
  return html.replaceAll(`data-nav="${page}"`, `data-nav="${page}" aria-current="page"`);
}

const escapeAttr = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

export function productPageHtml(template: string, slug: string): string {
  const p = products.find((x) => x.slug === slug);
  if (!p) return template;
  const glazeNames = p.glazes.map((g) => getGlaze(g)?.name).join(', ');
  const title = `${p.name} · ${getCategory(p.category)?.name ?? ''} · Kiln ceramics studio`;
  const description = `${p.summary} Handmade stoneware from €${p.price}, glazed in ${glazeNames}.`;
  return template
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${escapeAttr(description)}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${escapeAttr(title)}$2`)
    .replace('data-product-slug=""', `data-product-slug="${slug}"`);
}

export default function kilnHtml(): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'kiln-html',
    configResolved(c) {
      config = c;
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return markCurrentNav(includePartials(html))
          .replace(RENDER, (_, name: string) => renderStatic(name, config.base))
          .replaceAll('%BASE%', config.base);
      },
    },
    configureServer(server) {
      // Full reload when a partial changes: partials are not in Vite's module graph.
      server.watcher.add(PARTIALS);
      server.watcher.on('change', (file) => {
        if (file.startsWith(PARTIALS)) server.ws.send({ type: 'full-reload' });
      });
      // /product/<slug>/ → product template (the page reads the slug from the URL).
      server.middlewares.use((req, _res, next) => {
        const base = config.base.replace(/\/$/, '');
        const match = req.url && new RegExp(`^${base}/product/([a-z0-9-]+)/?(\\?.*)?$`).exec(req.url);
        if (match) req.url = `${base}/product/index.html${match[2] ?? ''}`;
        next();
      });
    },
    // `post`: Vite's own HTML plugin emits the .html assets during generateBundle, so run after it.
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        // Pages whose content comes synchronously from static data or localStorage
        // (<body data-render="sync">) block first render on their small entry script, so the
        // first frame already holds the real content: no layout shift, and the product hero
        // exists for the cross-document view transition. Vite rewrites the entry <script> and
        // drops a `blocking` attribute written in the source, so it is added here instead.
        for (const file of Object.values(bundle)) {
          if (file.type !== 'asset' || !file.fileName.endsWith('.html')) continue;
          const source = String(file.source);
          if (source.includes('data-render="sync"')) {
            file.source = source.replace('<script type="module" crossorigin', '<script type="module" blocking="render" crossorigin');
          }
        }
        const template = bundle['product/index.html'];
        if (!template || template.type !== 'asset') return;
        const html = String(template.source);
        for (const p of products) {
          this.emitFile({ type: 'asset', fileName: `product/${p.slug}/index.html`, source: productPageHtml(html, p.slug) });
        }
      },
    },
  };
}
