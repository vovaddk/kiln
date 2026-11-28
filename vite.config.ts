import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import kilnHtml from './plugins/kiln-html.ts';

const r = (p: string) => resolve(import.meta.dirname, p);

// BASE is set by the GitHub Pages workflow (e.g. "/kiln/"); local builds serve from "/".
const base = process.env.BASE ?? '/';

export default defineConfig({
  base,
  appType: 'mpa',
  plugins: [kilnHtml()],
  input: {
    home: r('index.html'),
    shop: r('shop/index.html'),
    product: r('product/index.html'),
    cart: r('cart/index.html'),
    checkout: r('checkout/index.html'),
    order: r('order/index.html'),
    about: r('about/index.html'),
    notFound: r('404.html'),
  },
  build: {
    target: 'es2022',
    cssMinify: true,
    assetsInlineLimit: 0,
  },
});
