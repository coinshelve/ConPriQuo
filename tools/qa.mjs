#!/usr/bin/env node
/**
 * Automated QA against a running build of the whole site. It exercises every page the
 * way a visitor and a search engine would and reports what it finds; it exits non-zero
 * if any check fails.
 *
 *   npm run build && npm run preview     (in another terminal; preview serves port 4322 here)
 *   node tools/qa.mjs --url http://127.0.0.1:4322/
 *
 * The pages come from src/data/site.ts, so a page added there is tested without editing
 * this file. Sections (run a few with --only pages,links):
 *
 *   pages     every page: clean load, no third-party requests, outline, copy rules, titles,
 *             descriptions, canonical and social tags, structured data, images, anchors,
 *             enquiry links, landmarks and the current page in the header
 *   links     every internal link resolves; every page is linked from another page
 *   seo       robots.txt, the sitemap and the robots meta tag agree with each other
 *   a11y      axe rules for every page at desktop and phone width, and the open menu
 *   overflow  horizontal overflow at eight widths on every page
 *   dialog    the enquiry dialog: opening, validation, the email handoff, closing, focus
 *   nojs      every page without JavaScript, and the phone menu
 *   motion    reduced motion
 *   metrics   loading metrics for three pages, desktop and a throttled phone
 *
 * Narrow it with --pages home,cpq (page keys). Use a production build (npm run build,
 * npm run preview): the development server adds requests and scripts of its own.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, loadEverything, option, wait } from './lib/browser.mjs';
import { BRITISH_IN_TEXT } from './lib/spelling.mjs';
import { enquiry, nav, pages, parentOf } from '../src/data/site.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = new URL(option('url', 'http://127.0.0.1:4322/'));
if (!base.pathname.endsWith('/')) base.pathname += '/';
const urlOf = (path) => new URL(path.replace(/^\//, ''), base).href;
const onlySections = option('only', '').split(',').filter(Boolean);
const wants = (name) => onlySections.length === 0 || onlySections.includes(name);
const wantedKeys = option('pages', '').split(',').filter(Boolean);
const entries = Object.entries(pages)
  .filter(([key]) => wantedKeys.length === 0 || wantedKeys.includes(key))
  .map(([key, info]) => ({ key, ...info }));

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const MAILTO_PREFIX = 'mailto:admin@conpriquo-solutions.in?subject=';
const MAILTO_LIMIT = 1900;
// The em dash and the en dash, written as code points so this file follows the house rule it enforces.
const DASHES = new RegExp(`[${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`, 'g');
const OPTIONS = enquiry.services.flatMap((group) => group.options);

const results = [];
const record = (name, pass, detail = '') => {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

/** Collects one check's outcome per page, then reports it as a single line. */
function collector() {
  const checks = new Map();
  return {
    note(name, key, ok, detail = '') {
      if (!checks.has(name)) checks.set(name, []);
      if (!ok) checks.get(name).push(detail ? `${key}: ${detail}` : key);
    },
    report(count) {
      for (const [name, failures] of checks) record(`${name}`, failures.length === 0, failures.length ? failures.join(' | ') : `${count} pages`);
    },
  };
}

/** Opens one page. Everything the page does wrong while loading is returned in `problems`. */
async function open(browser, url, { width = 1440, height = 900, mobile = false, reducedMotion = false, javascript = true, expectMissing = false } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  if (reducedMotion) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  if (!javascript) await page.setJavaScriptEnabled(false);
  const problems = [];
  const outside = [];
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()}`));
  page.on('response', (r) => {
    if (r.status() >= 400 && !(expectMissing && r.url() === url)) problems.push(`http ${r.status()}: ${r.url()}`);
  });
  page.on('request', (r) => {
    const target = r.url();
    if (!target.startsWith('data:') && !target.startsWith('blob:') && new URL(target).origin !== base.origin) outside.push(target);
  });
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
  if (javascript) await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' });
  return { page, problems, outside };
}

/** Splits a mailto link the way a mail handler does: address, then `&` separated fields. */
function parseMailto(href) {
  const decode = (s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return '';
    }
  };
  const q = href.indexOf('?');
  const fields = q < 0 ? [] : href.slice(q + 1).split('&');
  const raw = {};
  for (const field of fields) {
    const eq = field.indexOf('=');
    raw[eq < 0 ? field : field.slice(0, eq)] = eq < 0 ? '' : field.slice(eq + 1);
  }
  return { fieldNames: Object.keys(raw), fieldCount: fields.length, rawBody: raw.body ?? '', body: decode(raw.body ?? ''), subject: decode(raw.subject ?? '') };
}

/** Everything about a loaded page that the checks below need, read in one pass. */
const inspect = () => {
  const text = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim();
  const meta = (selector, attr = 'content') => document.querySelector(selector)?.getAttribute(attr) ?? '';
  const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).map((h) => ({ level: Number(h.tagName[1]), text: text(h) }));
  const ldRaw = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => s.textContent);
  const ld = ldRaw.map((raw) => {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  });
  const nodes = ld.filter(Boolean).flatMap((doc) => (Array.isArray(doc['@graph']) ? doc['@graph'] : [doc]));
  const types = nodes.flatMap((node) => [].concat(node['@type'] ?? []));
  const faqNodes = nodes.filter((node) => [].concat(node['@type'] ?? []).includes('FAQPage'));
  const faq = faqNodes.flatMap((node) => (node.mainEntity ?? []).map((q) => ({ q: q.name ?? '', a: q.acceptedAnswer?.text ?? '' })));
  const anchors = Array.from(document.querySelectorAll('a[href]')).map((a) => ({
    href: a.href,
    raw: a.getAttribute('href'),
    target: a.target,
    rel: a.rel,
    text: text(a),
  }));
  const visible = document.body.innerText;
  // Everything a visitor or a screen reader is given as words: the text on the page, the label,
  // alt and title attributes, and the titles and descriptions inside the drawings.
  const labels = Array.from(document.querySelectorAll('[aria-label], [alt], [title]')).flatMap((el) => ['aria-label', 'alt', 'title'].map((name) => el.getAttribute(name) ?? ''));
  const drawingText = Array.from(document.querySelectorAll('svg title, svg desc')).map((el) => el.textContent ?? '');
  const readable = [visible, ...labels, ...drawingText].join('\n');
  const meaningful = (selector) => Array.from(document.querySelectorAll(selector));
  return {
    title: document.title,
    description: meta('meta[name="description"]'),
    canonical: meta('link[rel="canonical"]', 'href'),
    robots: meta('meta[name="robots"]'),
    ogTitle: meta('meta[property="og:title"]'),
    ogDescription: meta('meta[property="og:description"]'),
    ogUrl: meta('meta[property="og:url"]'),
    ogImage: meta('meta[property="og:image"]'),
    twitterCard: meta('meta[name="twitter:card"]'),
    lang: document.documentElement.lang,
    h1: headings.filter((h) => h.level === 1).map((h) => h.text),
    skips: headings.filter((h, i) => i > 0 && h.level > headings[i - 1].level + 1).map((h) => h.text),
    visible,
    readable,
    ldRaw,
    ldParsed: ld.map((doc) => doc !== null),
    types,
    faq,
    anchors,
    missingTargets: anchors
      .filter((a) => a.raw.startsWith('#') && a.raw.length > 1 && !document.getElementById(decodeURIComponent(a.raw.slice(1))))
      .map((a) => a.raw),
    images: Array.from(document.images).map((img) => ({ src: img.currentSrc || img.src, alt: img.getAttribute('alt'), ok: img.complete && img.naturalWidth > 0 })),
    openers: meaningful('[data-enquiry]').map((el) => ({ tag: el.tagName, href: el.getAttribute('href') ?? '', service: el.dataset.enquiryService ?? null, note: el.dataset.enquiryNote ?? null, text: text(el) })),
    mains: document.querySelectorAll('main').length,
    headers: document.querySelectorAll('header').length,
    footers: document.querySelectorAll('footer').length,
    navCurrent: meaningful('.site-nav > ul > li > a[aria-current]').map((a) => text(a)),
    subCurrent: meaningful('.site-nav__sub [aria-current]').map((a) => text(a)),
    scripts: Array.from(document.scripts).filter((s) => s.src).map((s) => s.src),
    inlineHandlers: meaningful('[onclick], [onload], [onerror]').length,
    words: visible.split(/\s+/).length,
  };
};

const normalize = (s) => s.replace(/\s+/g, ' ').trim();
const browser = await launch();
const crawled = new Map();
let robotsContent = '';

try {
  // ------------------------------------------------------------ pages
  if (wants('pages') || wants('links') || wants('seo')) {
    const c = collector();
    const titles = new Map();
    const descriptions = new Map();
    for (const entry of entries) {
      const { page, problems, outside } = await open(browser, urlOf(entry.path));
      await loadEverything(page);
      const doc = await page.evaluate(inspect);
      await page.close();
      crawled.set(entry.key, { entry, anchors: doc.anchors, openers: doc.openers });
      robotsContent ||= doc.robots;
      const key = entry.key;

      c.note('every page loads without console, page or network errors', key, problems.length === 0, problems.slice(0, 2).join(' ; '));
      c.note('no request leaves the site: no third parties, no analytics, no external scripts', key, outside.length === 0, outside.slice(0, 2).join(' ; '));
      c.note('exactly one h1, and heading levels never skip', key, doc.h1.length === 1 && doc.skips.length === 0, `${doc.h1.length} h1, skips: ${doc.skips.join(', ')}`);

      const words = [doc.readable, doc.title, doc.description, doc.ogTitle, doc.ogDescription, ...doc.ldRaw];
      const dashHits = words.reduce((n, s) => n + (s.match(DASHES)?.length ?? 0), 0);
      c.note('no em or en dash in visible text, labels, titles, descriptions or structured data', key, dashHits === 0, `${dashHits} found`);
      const spellingHits = [...new Set(words.flatMap((s) => s.match(BRITISH_IN_TEXT) ?? []))];
      c.note('American English in visible text, labels, titles, descriptions and structured data', key, spellingHits.length === 0, spellingHits.join(', '));

      c.note('title is 15 to 60 characters and matches site.ts', key, doc.title.length >= 15 && doc.title.length <= 60 && doc.title === entry.title, `${doc.title.length}: ${doc.title}`);
      c.note('meta description is 60 to 155 characters and matches site.ts', key, doc.description.length >= 60 && doc.description.length <= 155 && doc.description === entry.description, `${doc.description.length}`);
      if (titles.has(doc.title)) c.note('titles and descriptions are unique', key, false, `title shared with ${titles.get(doc.title)}`);
      if (descriptions.has(doc.description)) c.note('titles and descriptions are unique', key, false, `description shared with ${descriptions.get(doc.description)}`);
      titles.set(doc.title, key);
      descriptions.set(doc.description, key);
      c.note('titles and descriptions are unique', key, true);

      const wantedCanonical = new URL(entry.path, 'https://conpriquo-solutions.in').href;
      c.note('canonical is the production address of the page', key, doc.canonical === wantedCanonical, doc.canonical);
      c.note('social tags: og:title, og:description, og:url, og:image, twitter:card', key, Boolean(doc.ogTitle && doc.ogDescription && doc.ogUrl && doc.ogImage && doc.twitterCard), '');
      c.note('document language is English', key, doc.lang === 'en', doc.lang);

      const faqMissing = doc.faq.filter((item) => !normalize(doc.visible).includes(normalize(item.q)) || !normalize(doc.visible).includes(normalize(item.a)));
      c.note(
        'structured data parses, inner pages carry breadcrumbs, FAQ markup matches visible text',
        key,
        doc.ldRaw.length >= 1 && doc.ldParsed.every(Boolean) && (key === 'home' || doc.types.includes('BreadcrumbList')) && faqMissing.length === 0,
        `${doc.ldRaw.length} blocks, parsed ${doc.ldParsed.join('/')}, types ${doc.types.join(',')}, FAQ not on page: ${faqMissing.map((f) => f.q).join(' | ')}`,
      );

      const badImages = doc.images.filter((img) => img.alt === null || !img.ok);
      c.note('every image has an alt attribute and loads', key, badImages.length === 0, badImages.map((img) => `${img.src} alt=${img.alt}`).join(' ; '));
      c.note('every in-page link has a target', key, doc.missingTargets.length === 0, doc.missingTargets.join(', '));

      const notLinks = doc.openers.filter((o) => o.tag !== 'A' || !o.href.startsWith('mailto:'));
      const badService = doc.openers.filter((o) => o.service !== null && !OPTIONS.includes(o.service));
      c.note(
        'every enquiry opener is a mailto link, and the service it names is a dropdown option',
        key,
        doc.openers.length > 0 && notLinks.length === 0 && badService.length === 0,
        `${doc.openers.length} openers; not links: ${notLinks.map((o) => o.text).join(', ')}; unknown service: ${badService.map((o) => o.service).join(', ')}`,
      );

      c.note('one main landmark, a header and a footer', key, doc.mains === 1 && doc.headers >= 1 && doc.footers >= 1, `${doc.mains} main, ${doc.headers} header, ${doc.footers} footer`);

      const parent = parentOf[entry.key];
      const currentLabel = nav.includes(entry.key) ? entry.label : parent && nav.includes(parent) ? pages[parent].label : null;
      c.note(
        'the header marks the current page, or its parent, and nothing else',
        key,
        currentLabel === null ? doc.navCurrent.length === 0 : doc.navCurrent.length === 1 && doc.navCurrent[0].includes(currentLabel),
        `${doc.navCurrent.join(' | ') || 'none'}, wanted ${currentLabel ?? 'none'}`,
      );

      const ownLabel = parent && nav.includes(parent) ? entry.label : null;
      c.note(
        'a sub-page is marked in the header menu under its parent',
        key,
        ownLabel === null ? doc.subCurrent.length === 0 : doc.subCurrent.length === 1 && doc.subCurrent[0].includes(ownLabel),
        `${doc.subCurrent.join(' | ') || 'none'}, wanted ${ownLabel ?? 'none'}`,
      );

      const ownScripts = doc.scripts.filter((s) => new URL(s).origin === base.origin);
      c.note('scripts: only the site\'s own bundle, no inline event handlers', key, ownScripts.length === doc.scripts.length && doc.inlineHandlers === 0, `${doc.scripts.length} scripts, ${doc.inlineHandlers} inline handlers`);
    }
    if (wants('pages')) {
      c.report(entries.length);

      // The not-found page: a real page, and a 404 for an address that is not one.
      const missing = urlOf('this-page-does-not-exist/');
      const { page, outside } = await open(browser, missing, { expectMissing: true });
      const state = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent.trim() ?? '', links: document.querySelectorAll('main a[href]').length, robots: document.querySelector('meta[name="robots"]')?.content ?? '' }));
      const status = (await fetch(missing)).status;
      record('an unknown address returns 404 with a page that explains and links onward', status === 404 && state.h1.length > 0 && state.links >= 2 && outside.length === 0, `status ${status}, h1 "${state.h1}", ${state.links} links, robots "${state.robots}"`);
      await page.close();
    }
  }

  // ------------------------------------------------------------ links
  if (wants('links')) {
    const internal = new Map();
    const broken = [];
    const unsafe = [];
    for (const { entry, anchors } of crawled.values()) {
      for (const a of anchors) {
        let target;
        try {
          target = new URL(a.href);
        } catch {
          broken.push(`${entry.key}: ${a.raw}`);
          continue;
        }
        if (target.protocol === 'mailto:' || target.protocol === 'tel:') continue;
        if (target.origin !== base.origin) {
          if (a.target === '_blank' && !/noopener/.test(a.rel)) unsafe.push(`${entry.key}: ${a.href}`);
          continue;
        }
        target.hash = '';
        if (!internal.has(target.href)) internal.set(target.href, `${entry.key} "${a.text}"`);
      }
    }
    for (const [href, from] of internal) {
      const response = await fetch(href, { method: 'HEAD', redirect: 'manual' }).catch(() => null);
      if (!response || response.status !== 200) broken.push(`${from} -> ${href} (${response?.status ?? 'no response'})`);
    }
    record('every internal link resolves to a page or file (200, no redirect)', broken.length === 0, broken.length ? broken.slice(0, 6).join(' | ') : `${internal.size} addresses`);
    record('external links that open a new tab say noopener', unsafe.length === 0, unsafe.join(' | '));

    const inbound = new Map(entries.map((e) => [e.path, new Set()]));
    for (const { entry, anchors } of crawled.values()) {
      for (const a of anchors) {
        const target = new URL(a.href);
        if (target.origin !== base.origin) continue;
        const path = `/${decodeURIComponent(target.pathname).slice(base.pathname.length)}`;
        if (inbound.has(path) && path !== entry.path) inbound.get(path).add(entry.key);
      }
    }
    const orphans = entries.filter((e) => e.path !== '/' && inbound.get(e.path).size === 0).map((e) => e.key);
    record('every page is linked from at least one other page', orphans.length === 0, orphans.join(', '));
    const thin = entries.filter((e) => e.path !== '/' && inbound.get(e.path).size < 2).map((e) => `${e.key} (${inbound.get(e.path).size})`);
    record('every page is linked from at least two pages', thin.length === 0, thin.join(', '));
  }

  // ------------------------------------------------------------ seo
  if (wants('seo')) {
    const robotsText = await fetch(urlOf('robots.txt')).then((r) => (r.ok ? r.text() : ''));
    const llmsText = await fetch(urlOf('llms.txt')).then((r) => (r.ok ? r.text() : ''));
    const noindex = /noindex/i.test(robotsContent);
    const sitemapResponse = await fetch(urlOf('sitemap-index.xml'));
    if (noindex) {
      record('seo (this build is noindex): robots.txt disallows everything and there is no sitemap', /Disallow:\s*\/\s*$/m.test(robotsText) && !sitemapResponse.ok, `robots.txt ${robotsText.length} characters, sitemap ${sitemapResponse.status}`);
      record('seo (this build is noindex): llms.txt says it is a preview and lists no pages', /preview build/i.test(llmsText) && !/\]\(/.test(llmsText), `llms.txt ${llmsText.length} characters`);
    } else {
      const index = sitemapResponse.ok ? await sitemapResponse.text() : '';
      const first = (index.match(/<loc>([^<]+)<\/loc>/) ?? [])[1];
      const map = first ? await fetch(first.replace('https://conpriquo-solutions.in/', urlOf(''))).then((r) => (r.ok ? r.text() : '')) : '';
      const listed = (map.match(/<loc>([^<]+)<\/loc>/g) ?? []).map((loc) => new URL(loc.replace(/<\/?loc>/g, '')).pathname);
      const missing = entries.filter((e) => !listed.includes(e.path)).map((e) => e.key);
      record('seo (indexable build): robots.txt names the sitemap, and the sitemap lists every page', /Sitemap:\s*https:\/\/conpriquo-solutions\.in\//.test(robotsText) && missing.length === 0, `missing from the sitemap: ${missing.join(', ') || 'none'}`);
      const unlisted = entries.filter((e) => e.path !== '/' && !llmsText.includes(`https://conpriquo-solutions.in${e.path})`)).map((e) => e.key);
      record('seo (indexable build): llms.txt links every page except the home page', unlisted.length === 0, `missing from llms.txt: ${unlisted.join(', ') || 'none'}`);
    }
  }

  // ------------------------------------------------------------ a11y
  if (wants('a11y')) {
    const axeSource = readFileSync(resolve(root, 'node_modules/axe-core/axe.min.js'), 'utf8');
    const runAxe = (page, selector) =>
      page.evaluate(
        async (sel, tags) => {
          const context = sel ? document.querySelector(sel) : document;
          const run = await window.axe.run(context, { runOnly: { type: 'tag', values: tags } });
          return run.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, sample: v.nodes[0]?.target?.join(' ') }));
        },
        selector,
        AXE_TAGS,
      );
    const describe = (violations) => violations.map((v) => `${v.id} [${v.impact}] x${v.nodes} ${v.sample}`).join(' | ');
    for (const [label, size] of [
      ['desktop 1440', { width: 1440, height: 900 }],
      ['phone 390', { width: 390, height: 844, mobile: true }],
    ]) {
      const failures = [];
      for (const entry of entries) {
        const { page } = await open(browser, urlOf(entry.path), size);
        await page.addScriptTag({ content: axeSource });
        const found = await runAxe(page, '');
        if (found.length) failures.push(`${entry.key}: ${describe(found)}`);
        await page.close();
      }
      record(`axe: no WCAG A or AA violations on any page at ${label}`, failures.length === 0, failures.slice(0, 4).join(' || '));
    }
    {
      const { page } = await open(browser, urlOf('/'), { width: 390, height: 844, mobile: true });
      await page.addScriptTag({ content: axeSource });
      await page.evaluate(() => document.querySelector('details[data-menu]')?.setAttribute('open', ''));
      await wait(300);
      const found = await runAxe(page, 'header');
      record('axe: no violations with the phone menu open', found.length === 0, describe(found));
      await page.close();
    }
  }

  // ------------------------------------------------------------ overflow at eight widths
  if (wants('overflow')) {
    const widths = [320, 360, 390, 768, 1024, 1280, 1440, 1920];
    const bad = [];
    for (const entry of entries) {
      const { page } = await open(browser, urlOf(entry.path), { width: 1440, height: 900 });
      for (const width of widths) {
        await page.setViewport({ width, height: width < 700 ? 760 : 900, deviceScaleFactor: 1, isMobile: width < 700, hasTouch: width < 700 });
        await wait(250);
        const overflow = await page.evaluate(() => {
          const worst = { extra: document.documentElement.scrollWidth - document.documentElement.clientWidth, who: '' };
          const vw = document.documentElement.clientWidth;
          // Something that sits inside a container the visitor scrolls on purpose (the strip
          // of sibling pages under the header, a wide table) is not overflowing the page.
          const scrolledInside = (el) => {
            for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
              const overflowX = getComputedStyle(n).overflowX;
              if ((overflowX === 'auto' || overflowX === 'scroll') && n.getBoundingClientRect().right <= vw + 1) return true;
            }
            return false;
          };
          for (const el of document.querySelectorAll('main *, header *, footer *')) {
            const r = el.getBoundingClientRect();
            if (r.width && r.right > vw + 1 && getComputedStyle(el).position !== 'fixed' && !el.closest('pre, .lattice, .visually-hidden, details:not([open]) > :not(summary)') && !scrolledInside(el)) {
              worst.who = `${el.tagName.toLowerCase()}.${String(el.className.baseVal ?? el.className).split(' ')[0]} right=${Math.round(r.right)}`;
              break;
            }
          }
          return worst;
        });
        if (overflow.extra > 0 || overflow.who) bad.push(`${entry.key} @${width}: +${overflow.extra}px ${overflow.who}`);
      }
      await page.close();
    }
    record(`no horizontal overflow on any page at ${widths.join(', ')} px`, bad.length === 0, bad.slice(0, 6).join(' | '));
  }

  // ------------------------------------------------------------ enquiry dialog
  if (wants('dialog')) {
    const home = urlOf('/');
    const { page } = await open(browser, home);
    await wait(500);
    const sent = [];
    page.on('request', (r) => {
      if (r.method() !== 'GET') sent.push(`${r.method()} ${r.url()}`);
    });
    // The handoff is a script navigation to a mailto link. It is recorded, then cancelled,
    // so a test run never opens an email app on the machine it runs on.
    const guardHandoff = () =>
      page.evaluate(() => {
        window.__handoffs = [];
        window.navigation?.addEventListener('navigate', (event) => {
          if (!event.destination.url.startsWith('mailto:')) return;
          window.__handoffs.push(event.destination.url);
          event.preventDefault();
        });
      });
    const HEADER_CONTROL = 'header [data-enquiry]';
    const settle = async (ms = 700) => {
      await wait(ms);
      await page.evaluate(() => {
        for (const animation of document.querySelector('[data-enquiry-dialog]').getAnimations({ subtree: true })) {
          try {
            animation.finish();
          } catch {
            // an endless animation has no end state to jump to
          }
        }
      });
    };
    const untilClosed = () =>
      page
        .waitForFunction(() => !document.querySelector('[data-enquiry-dialog]').open && !document.documentElement.classList.contains('has-dialog'), { timeout: 5000 })
        .catch(() => {});
    const dialogState = () =>
      page.evaluate((headerControl) => {
        const dialog = document.querySelector('[data-enquiry-dialog]');
        const active = document.activeElement;
        const shown = (el) => Boolean(el) && !el.hidden && el.getClientRects().length > 0;
        return {
          open: dialog.open,
          hasDialog: document.documentElement.classList.contains('has-dialog'),
          focus: active ? active.id || active.tagName.toLowerCase() : '',
          focusOnHeaderControl: active === document.querySelector(headerControl),
          formShown: shown(dialog.querySelector('[data-enquiry-form]')),
          doneShown: shown(dialog.querySelector('[data-enquiry-done]')),
          doneText: dialog.querySelector('[data-enquiry-done-text]').textContent.trim(),
          status: dialog.querySelector('[data-enquiry-status]').textContent.trim(),
          href: dialog.querySelector('a[data-enquiry-mailto]').getAttribute('href') ?? '',
          handoffs: window.__handoffs ?? [],
        };
      }, HEADER_CONTROL);
    const fieldState = () =>
      page.evaluate(() => {
        const state = {};
        for (const name of ['service', 'name', 'phone', 'email']) {
          const input = document.getElementById(`enq-${name}`);
          const field = input.closest('.field');
          const own = field.querySelector('.field__error');
          const describedBy = input.getAttribute('aria-describedby');
          const error = describedBy ? document.getElementById(describedBy) : null;
          state[name] = {
            invalid: field.classList.contains('is-invalid'),
            ariaInvalid: input.getAttribute('aria-invalid'),
            describedBy,
            pointsAtOwnError: Boolean(error) && error === own,
            errorShown: Boolean(error) && !error.hidden && error.getClientRects().length > 0 && getComputedStyle(error).visibility !== 'hidden',
            errorText: error ? error.textContent.trim() : '',
            ownErrorHidden: own.hidden || own.getClientRects().length === 0,
          };
        }
        return state;
      });
    const flagged = (f) => f.invalid && f.ariaInvalid === 'true' && f.pointsAtOwnError && f.errorShown && f.errorText.length > 0;
    const cleared = (f) => !f.invalid && f.ariaInvalid === null && f.describedBy === null && f.ownErrorHidden;
    const names = (fields, test) => Object.keys(fields).filter((name) => test(fields[name]));
    const openFromHeader = async () => {
      await page.evaluate(() => window.scrollTo(0, 0));
      await wait(400);
      await page.click(HEADER_CONTROL);
      await settle();
    };
    const submit = async () => {
      await page.click('[data-enquiry-submit]');
      await wait(400);
    };
    const retype = async (selector, text) => {
      await page.focus(selector);
      await page.keyboard.down('Control');
      await page.keyboard.press('KeyA');
      await page.keyboard.up('Control');
      await page.keyboard.press('Backspace');
      if (text) await page.type(selector, text);
    };
    await guardHandoff();

    // a. the header control opens it
    const headerText = await page.evaluate((sel) => document.querySelector(sel)?.textContent.replace(/\s+/g, ' ').trim() ?? '', HEADER_CONTROL);
    await openFromHeader();
    let dlg = await dialogState();
    record(
      'enquiry: the header control opens the dialog with focus on the service select',
      /talk to us/i.test(headerText) && dlg.open && dlg.hasDialog && dlg.focus === 'enq-service',
      `control "${headerText}", open ${dlg.open}, has-dialog ${dlg.hasDialog}, focus on ${dlg.focus}`,
    );
    const offered = await page.evaluate(() => Array.from(document.querySelectorAll('#enq-service option')).map((o) => o.value).filter(Boolean));
    record('enquiry: the dropdown offers exactly the services in site.ts', JSON.stringify(offered) === JSON.stringify(OPTIONS), `${offered.length} options`);

    // b. an empty submission
    await submit();
    let fields = await fieldState();
    dlg = await dialogState();
    record(
      'enquiry: an empty submission marks service, name, phone and email, and says so',
      names(fields, flagged).length === 4 && dlg.focus === 'enq-service' && dlg.status.length > 0 && dlg.formShown && !dlg.doneShown,
      `flagged ${names(fields, flagged).join(' ') || 'none'}, focus on ${dlg.focus}, status "${dlg.status}"`,
    );

    // c. malformed phone and email
    const entered = { service: offered[0] ?? '', name: 'QA Tester', phone: '+91 98765 43210', email: 'qa.tester@example.com', requirement: 'Sellers quote from spreadsheets & approvals happen by email.' };
    await page.select('#enq-service', entered.service);
    await page.type('#enq-name', entered.name);
    await page.type('#enq-phone', '12ab');
    await page.type('#enq-email', 'name@company');
    await submit();
    fields = await fieldState();
    dlg = await dialogState();
    record(
      'enquiry: a malformed phone and a malformed email are both rejected',
      flagged(fields.phone) && flagged(fields.email) && cleared(fields.service) && cleared(fields.name) && dlg.focus === 'enq-phone' && !dlg.doneShown && dlg.handoffs.length === 0,
      `phone ${flagged(fields.phone) ? 'rejected' : 'accepted'}, email ${flagged(fields.email) ? 'rejected' : 'accepted'}, focus on ${dlg.focus}`,
    );

    // d. the error leaves as the field is corrected, and only that field's error
    await retype('#enq-phone', '+91 98');
    const partway = await fieldState();
    await page.type('#enq-phone', '765 43210');
    fields = await fieldState();
    record(
      'enquiry: correcting a field clears its error as you type',
      flagged(partway.phone) && cleared(fields.phone) && flagged(fields.email),
      `error while too short: ${flagged(partway.phone)}, cleared after correcting: ${cleared(fields.phone)}, email error kept: ${flagged(fields.email)}`,
    );

    // e. a valid submission is handed to the email app, and nothing is posted
    await retype('#enq-email', entered.email);
    await page.type('#enq-requirement', entered.requirement);
    await submit();
    dlg = await dialogState();
    {
      const mail = parseMailto(dlg.href);
      const lines = mail.body.split('\r\n');
      const missing = Object.entries(entered)
        .filter(([, value]) => !mail.body.includes(value))
        .map(([key]) => key);
      const crlf = mail.rawBody.includes('%0D%0A') && !/[\r\n]/.test(lines.join('')) && lines.length >= 5;
      const handedOver = dlg.handoffs.length === 1 && dlg.handoffs[0] === dlg.href;
      record(
        'enquiry: a valid request becomes a mailto with every value, CRLF line breaks and no POST',
        dlg.doneShown && !dlg.formShown && dlg.href.startsWith(MAILTO_PREFIX) && mail.fieldCount === 2 && mail.fieldNames.join() === 'subject,body' && missing.length === 0 && crlf && handedOver && sent.length === 0,
        `done panel ${dlg.doneShown}, ${dlg.href.length} characters, ${lines.length} lines, missing: ${missing.join(' ') || 'nothing'}, CRLF ${crlf}, handed to the email app ${handedOver}, other requests: ${sent.length ? sent.join(' ') : 'none'}`,
      );
    }

    // f. a requirement at the field's 1200 character limit
    await page.click('[data-enquiry-done] [data-enquiry-close]');
    await wait(400);
    await openFromHeader();
    const long = 'We need our CPQ rules and price book put right, as it is now too slow to use on a big deal. '.repeat(14).slice(0, 1200);
    await page.evaluate((text) => {
      const area = document.getElementById('enq-requirement');
      area.value = text;
      area.dispatchEvent(new Event('input', { bubbles: true }));
    }, long);
    const typedLength = await page.evaluate(() => document.getElementById('enq-requirement').value.length);
    await submit();
    dlg = await dialogState();
    {
      const mail = parseMailto(dlg.href);
      const kept = mail.body.includes(long.slice(0, 200)) && !mail.body.includes(long);
      record(
        'enquiry: a 1200 character requirement keeps the mailto within 1900 characters and says it was shortened',
        typedLength === 1200 && dlg.doneShown && dlg.href.startsWith(MAILTO_PREFIX) && dlg.href.length <= MAILTO_LIMIT && kept && /shortened|only the first part/i.test(dlg.doneText) && sent.length === 0,
        `${typedLength} characters entered, link is ${dlg.href.length} characters, shortened in the link: ${kept}`,
      );
    }

    // g. Escape
    await page.keyboard.press('Escape');
    await untilClosed();
    await wait(200);
    dlg = await dialogState();
    record(
      'enquiry: Escape closes the dialog and returns focus to the control that opened it',
      !dlg.open && !dlg.hasDialog && dlg.focusOnHeaderControl,
      `open ${dlg.open}, has-dialog ${dlg.hasDialog}, focus on ${dlg.focusOnHeaderControl ? 'the header control' : dlg.focus}`,
    );

    // h. a call to action opens it with its own service and note, and the next opening
    // starts clean. The dialog keeps what was typed, so this starts from a fresh page.
    await page.goto(home, { waitUntil: 'networkidle0', timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' });
    await guardHandoff();
    await wait(600);
    const CTA = 'main [data-enquiry][data-enquiry-service]';
    const cta = await page.evaluate((sel) => {
      const link = document.querySelector(sel);
      if (!link) return null;
      return { service: link.dataset.enquiryService ?? '', note: link.dataset.enquiryNote ?? '' };
    }, CTA);
    const openFrom = async (selector) => {
      await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        el.scrollIntoView({ block: 'center' });
        el.click();
      }, selector);
      await settle();
      return page.evaluate(() => ({ service: document.getElementById('enq-service').value, requirement: document.getElementById('enq-requirement').value }));
    };
    const pressEscape = async () => {
      await page.keyboard.press('Escape');
      await untilClosed();
      await wait(150);
    };
    if (!cta) {
      record('enquiry: a call to action opens the dialog with its own service, and the next opening starts clean', false, `nothing on the home page matches ${CTA}`);
    } else {
      const first = await openFrom(CTA);
      dlg = await dialogState();
      // With a service already chosen, focus goes on to the name; otherwise it starts at the service.
      const focusOk = dlg.focus === (cta.service ? 'enq-name' : 'enq-service');
      await pressEscape();
      const second = await openFrom(HEADER_CONTROL);
      record(
        'enquiry: a call to action opens the dialog with its own service, and the next opening starts clean',
        first.service === cta.service && first.requirement === cta.note && second.service === '' && second.requirement === '' && focusOk,
        `call to action: "${first.service}" / "${first.requirement}"; header after it: "${second.service}" / "${second.requirement}"; focus on ${dlg.focus}`,
      );

      // Errors from an abandoned attempt are gone the next time the dialog opens.
      await submit();
      const flaggedBefore = names(await fieldState(), flagged);
      await pressEscape();
      await openFrom(CTA);
      const fieldsAfter = await fieldState();
      const statusAfter = (await dialogState()).status;
      record(
        'enquiry: errors from an earlier attempt are gone when it reopens',
        flaggedBefore.length === 4 && names(fieldsAfter, (f) => f.invalid).length === 0 && statusAfter === '',
        `flagged before closing: ${flaggedBefore.join(' ')}; still flagged after reopening: ${names(fieldsAfter, (f) => f.invalid).join(' ') || 'none'}; status "${statusAfter}"`,
      );
    }

    // i. a click on the backdrop
    if (!(await dialogState()).open) await openFromHeader();
    const backdrop = await page.evaluate(() => {
      const box = document.querySelector('[data-enquiry-dialog]').getBoundingClientRect();
      const x = box.left >= 16 ? box.left / 2 : window.innerWidth - (window.innerWidth - box.right) / 2;
      const y = box.top + box.height / 2;
      return { x, y, outside: x < box.left - 4 || x > box.right + 4 };
    });
    if (backdrop.outside) await page.mouse.click(backdrop.x, backdrop.y);
    await untilClosed();
    await wait(200);
    dlg = await dialogState();
    record('enquiry: a click on the backdrop closes the dialog', backdrop.outside && !dlg.open && !dlg.hasDialog, backdrop.outside ? `open ${dlg.open}, has-dialog ${dlg.hasDialog}` : 'no backdrop to click at this width');

    // j. axe inside the open dialog
    await page.addScriptTag({ content: readFileSync(resolve(root, 'node_modules/axe-core/axe.min.js'), 'utf8') });
    await openFromHeader();
    dlg = await dialogState();
    const axeDialog = dlg.open
      ? await page.evaluate(async (tags) => {
          const run = await window.axe.run(document.querySelector('[data-enquiry-dialog]'), { runOnly: { type: 'tag', values: tags } });
          return run.violations.map((v) => `${v.id} [${v.impact}] x${v.nodes.length} ${v.nodes[0]?.target?.join(' ')}`);
        }, AXE_TAGS)
      : ['the dialog did not open'];
    record('axe: no WCAG A or AA violations in the open enquiry dialog', axeDialog.length === 0, axeDialog.join(' | '));
    await page.close();

    // k. on a phone the dialog is the whole screen
    {
      const { page: phone } = await open(browser, home, { width: 390, height: 844, mobile: true });
      const opened = await phone.evaluate(() => {
        const link = Array.from(document.querySelectorAll('main [data-enquiry]')).find((el) => el.getClientRects().length > 0);
        if (!link) return '';
        link.scrollIntoView({ block: 'center' });
        link.setAttribute('data-qa-opener', '');
        return link.textContent.replace(/\s+/g, ' ').trim();
      });
      if (opened) {
        await wait(500);
        await phone.click('[data-qa-opener]');
        await wait(900);
        await phone.evaluate(() => {
          for (const animation of document.querySelector('[data-enquiry-dialog]').getAnimations({ subtree: true })) {
            try {
              animation.finish();
            } catch {
              // an endless animation has no end state to jump to
            }
          }
        });
      }
      const cover = await phone.evaluate(() => {
        const dialog = document.querySelector('[data-enquiry-dialog]');
        const box = dialog.getBoundingClientRect();
        return { open: dialog.open, left: box.left, top: box.top, right: box.right, bottom: box.bottom, vw: window.innerWidth, vh: window.innerHeight };
      });
      const round = (n) => Math.round(n * 10) / 10;
      record(
        'enquiry: at 390 x 844 the open dialog covers the whole viewport',
        cover.open && cover.left <= 0.5 && cover.top <= 0.5 && cover.right >= cover.vw - 0.5 && cover.bottom >= cover.vh - 0.5,
        `opened from "${opened}", dialog ${round(cover.left)},${round(cover.top)} to ${round(cover.right)},${round(cover.bottom)} in a ${cover.vw} x ${cover.vh} viewport`,
      );
      await phone.close();
    }
  }

  // ------------------------------------------------------------ no JavaScript
  if (wants('nojs')) {
    const failures = [];
    for (const entry of entries) {
      const { page } = await open(browser, urlOf(entry.path), { javascript: false });
      const state = await page.evaluate(() => {
        const hidden = Array.from(document.querySelectorAll('main *')).filter((el) => {
          const cs = getComputedStyle(el);
          return (cs.opacity === '0' || cs.visibility === 'hidden') && !el.closest('.visually-hidden, details:not([open])');
        }).length;
        const openers = Array.from(document.querySelectorAll('[data-enquiry]'));
        const dialog = document.querySelector('[data-enquiry-dialog]');
        return {
          h1: document.querySelector('h1')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
          hidden,
          navLinks: document.querySelectorAll('.site-nav a').length,
          enquiryLinks: openers.filter((el) => el.tagName === 'A' && (el.getAttribute('href') ?? '').startsWith('mailto:')).length,
          openers: openers.length,
          dialogShown: Boolean(dialog) && getComputedStyle(dialog).display !== 'none',
        };
      });
      if (!state.h1 || state.hidden > 0 || state.navLinks < 5 || state.enquiryLinks !== state.openers || state.dialogShown) failures.push(`${entry.key}: ${JSON.stringify(state)}`);
      await page.close();
    }
    record('no JavaScript: every page keeps its content, navigation and email links, and no dialog shows', failures.length === 0, failures.slice(0, 3).join(' | '));

    const { page } = await open(browser, urlOf('/'), { width: 390, height: 844, mobile: true, javascript: false });
    await page.click('details[data-menu] > summary');
    await wait(300);
    const menu = await page.evaluate(() => ({ open: document.querySelector('details[data-menu]').open, links: Array.from(document.querySelectorAll('details[data-menu] a')).filter((a) => a.getClientRects().length > 0).length }));
    record('no JavaScript: the phone menu still opens and shows its links', menu.open && menu.links >= 6, JSON.stringify(menu));
    await page.close();
  }

  // ------------------------------------------------------------ reduced motion
  if (wants('motion')) {
    const { page, problems } = await open(browser, urlOf('/'), { reducedMotion: true });
    await wait(600);
    await page.click('header [data-enquiry]');
    await wait(300);
    const running = await page.evaluate(() => document.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length);
    const opened = await page.evaluate(() => document.querySelector('[data-enquiry-dialog]').open);
    record('reduced motion: the dialog opens with no running animation, and nothing errors', opened && running === 0 && problems.length === 0, `${running} animations running, ${problems.length} problems`);
    await page.close();
  }

  // ------------------------------------------------------------ loading metrics
  if (wants('metrics')) {
    for (const profile of [
      { name: 'desktop', width: 1440, height: 900, mobile: false, cpu: 1 },
      { name: 'phone, 4x CPU slowdown', width: 390, height: 844, mobile: true, cpu: 4 },
    ]) {
      for (const key of ['home', 'services', 'cpq']) {
        if (!pages[key]) continue;
        const page = await browser.newPage();
        await page.setViewport({ width: profile.width, height: profile.height, deviceScaleFactor: profile.mobile ? 2 : 1, isMobile: profile.mobile, hasTouch: profile.mobile });
        const client = await page.createCDPSession();
        await client.send('Network.enable');
        await client.send('Network.setCacheDisabled', { cacheDisabled: true });
        await client.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu });
        let bytes = 0;
        let requests = 0;
        client.on('Network.loadingFinished', (e) => {
          bytes += e.encodedDataLength;
          requests++;
        });
        await page.evaluateOnNewDocument(() => {
          window.__m = { lcp: 0, lcpEl: '', cls: 0, long: 0 };
          new PerformanceObserver((list) => {
            for (const e of list.getEntries()) {
              window.__m.lcp = e.startTime;
              window.__m.lcpEl = e.element ? `${e.element.tagName}.${String(e.element.className).split(' ')[0]}` : '';
            }
          }).observe({ type: 'largest-contentful-paint', buffered: true });
          new PerformanceObserver((list) => {
            for (const e of list.getEntries()) if (!e.hadRecentInput) window.__m.cls += e.value;
          }).observe({ type: 'layout-shift', buffered: true });
          new PerformanceObserver((list) => {
            for (const e of list.getEntries()) window.__m.long += Math.max(0, e.duration - 50);
          }).observe({ type: 'longtask', buffered: true });
        });
        await page.goto(urlOf(pages[key].path), { waitUntil: 'networkidle0', timeout: 60000 });
        await wait(1500);
        const m = await page.evaluate(() => {
          const fcp = performance.getEntriesByName('first-contentful-paint')[0];
          return { ...window.__m, fcp: fcp ? fcp.startTime : 0 };
        });
        const line = `FCP ${Math.round(m.fcp)} ms, LCP ${Math.round(m.lcp)} ms (${m.lcpEl}), CLS ${m.cls.toFixed(3)}, blocking ${Math.round(m.long)} ms, ${requests} requests, ${(bytes / 1024).toFixed(0)} KB`;
        record(`metrics, ${key}, ${profile.name}: LCP under 2.5 s and CLS under 0.1 (local server)`, m.lcp > 0 && m.lcp < 2500 && m.cls < 0.1, line);
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
