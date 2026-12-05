#!/usr/bin/env node
/**
 * Captures a visual tour of the site for review: every page as one full-length image at a
 * desktop, a tablet and a phone size, plus the enquiry dialog, empty and with its
 * validation messages showing. The pages come from src/data/site.ts.
 *
 *   node tools/tour.mjs --url http://127.0.0.1:4321/ --out shots/tour
 *   node tools/tour.mjs --only phone --pages home,cpq
 *
 * Tall images are shown scaled down when they are opened; shots/slice.mjs cuts one into
 * pieces that can be read at full size.
 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { launch, loadEverything, option, wait } from './lib/browser.mjs';
import { pages } from '../src/data/site.ts';

const base = new URL(option('url', 'http://127.0.0.1:4321/'));
if (!base.pathname.endsWith('/')) base.pathname += '/';
const urlOf = (path) => new URL(path.replace(/^\//, ''), base).href;
const outDir = resolve(option('out', 'shots/tour'));
const only = option('only', '').split(',').filter(Boolean);
const wantedKeys = option('pages', '').split(',').filter(Boolean);

const PROFILES = [
  { name: 'desktop', width: 1440, height: 900, dpr: 1, mobile: false },
  { name: 'laptop', width: 1280, height: 720, dpr: 1, mobile: false },
  { name: 'tablet', width: 820, height: 1180, dpr: 1, mobile: true },
  { name: 'phone', width: 390, height: 844, dpr: 1, mobile: true },
].filter((p) => (only.length ? only.includes(p.name) : p.name !== 'laptop'));

const keys = Object.keys(pages).filter((key) => wantedKeys.length === 0 || wantedKeys.includes(key));

mkdirSync(outDir, { recursive: true });
const browser = await launch();

try {
  for (const profile of PROFILES) {
    const page = await browser.newPage();
    await page.setViewport({ width: profile.width, height: profile.height, deviceScaleFactor: profile.dpr, isMobile: profile.mobile, hasTouch: profile.mobile });
    for (const key of keys) {
      await page.goto(urlOf(pages[key].path), { waitUntil: 'networkidle0', timeout: 60000 });
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; } astro-dev-toolbar { display: none !important; }' });
      await loadEverything(page);
      await wait(400);
      const file = resolve(outDir, `${profile.name}-${key}.png`);
      await page.screenshot({ path: file, fullPage: true });
      console.log('wrote', file);
    }

    if (keys.includes('home')) {
      // The enquiry dialog: empty, then with its validation messages showing.
      await page.goto(urlOf(pages.home.path), { waitUntil: 'networkidle0', timeout: 60000 });
      await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; } astro-dev-toolbar { display: none !important; }' });
      await wait(400);
      await page.evaluate(() => document.querySelector('header [data-enquiry]')?.click());
      await wait(900);
      await page.screenshot({ path: resolve(outDir, `${profile.name}-enquiry.png`) });
      await page.evaluate(() => document.querySelector('[data-enquiry-submit]')?.click());
      await wait(700);
      await page.screenshot({ path: resolve(outDir, `${profile.name}-enquiry-errors.png`) });
      console.log('wrote', resolve(outDir, `${profile.name}-enquiry.png`), 'and -enquiry-errors.png');
    }
    await page.close();
  }
} finally {
  await browser.close();
}
