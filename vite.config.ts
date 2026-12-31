// vite.config.ts: the Start here configuration, with the Chemical Babel policy and two build plugins.
import { defineConfig, type Plugin } from 'vitest/config';

// The stylesheet names the fonts, so a browser finds them only once it has parsed the CSS, and the
// text reflows when they arrive. Preloading them from the page itself removes that shift.
// The href carries the configured base, so a project site under /<repo>/ asks for the right path.
function fontPreload(): Plugin {
  let base = '/';
  return {
    name: 'font-preload',
    apply: 'build',
    configResolved(config) { base = config.base; },
    transformIndexHtml: {
      order: 'post',
      handler: (_html, ctx) => Object.keys(ctx.bundle ?? {})
        .filter((file) => file.endsWith('.woff2'))
        .map((file) => ({
          tag: 'link',
          attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: base + file },
          injectTo: 'head-prepend' as const,
        })),
    },
  };
}

// Keep this text identical to the Content-Security-Policy line of public/_headers.
// It is the Start here policy plus: script-src 'self' 'unsafe-eval' (RDKit.js needs it).
const CSP = "default-src 'self'; script-src 'self' 'unsafe-eval'; img-src 'self' data: blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

// GitHub Pages serves a project site under /<repo>/. The deploy workflow sets BASE_PATH.
// Every asset path comes from import.meta.env.BASE_URL, so the app works at any base.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  preview: { port: 4173, strictPort: true, headers: { 'Content-Security-Policy': CSP } },
  // The engine runs in a module worker (PRD section 12, A-2 fallback).
  worker: { format: 'es' },
  test: { include: ['tests/unit/**/*.test.ts'], passWithNoTests: true, testTimeout: 120000 },
  plugins: [fontPreload(), {
    name: 'csp-meta',
    apply: 'build',
    // The built page carries the policy too, for a host that ignores public/_headers.
    // GitHub Pages sends no custom headers, so this element is the policy there.
    // A meta element cannot set frame-ancestors, so the plugin removes that one directive.
    transformIndexHtml: () => [{
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP.replace("; frame-ancestors 'none'", '') },
      injectTo: 'head-prepend',
    }],
  }],
});
