/**
 * Content and structure rules for the whole site, checked from the source files with no
 * browser. They hold the house rules in place: where a page is defined, what it may say
 * and what it may not. Run with `npm test`. The built pages are checked by tools/qa.mjs.
 *
 * Node reads src/data/site.ts directly (it strips the type annotations), so the pages
 * listed there are the pages tested here.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { BRITISH_IN_SOURCE, BRITISH_IN_TEXT } from '../tools/lib/spelling.mjs';
import { brief, company, enquiry, footerGroups, intentGroups, nav, pages, parentOf, published } from '../src/data/site.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');

/** Every file under a folder, as paths relative to the project root, in a stable order. */
function filesUnder(folder, extensions) {
  const base = resolve(root, folder);
  if (!existsSync(base)) return [];
  return readdirSync(base, { recursive: true })
    .map((name) => join(folder, String(name)))
    .filter((path) => statSync(resolve(root, path)).isFile() && extensions.some((ext) => path.endsWith(ext)))
    .sort();
}

const SOURCE = filesUnder('src', ['.astro', '.ts', '.css']);
const COPY = SOURCE.filter((path) => !path.endsWith('.css'));
const entries = Object.entries(pages);
const options = enquiry.services.flatMap((group) => group.options);

// ------------------------------------------------------------------ the pages in site.ts

test('every page has a root-relative path with a trailing slash, and the paths are unique', () => {
  const seen = new Set();
  for (const [key, page] of entries) {
    assert.match(page.path, /^\/([a-z0-9-]+\/)*$/, `${key}: ${page.path}`);
    assert.ok(!seen.has(page.path), `${key} repeats the path ${page.path}`);
    seen.add(page.path);
  }
});

test('every page has a source file at its path', () => {
  for (const [key, page] of entries) {
    // A page is either a folder's index.astro or a file named for the last part of its path.
    const candidates = page.path === '/' ? ['src/pages/index.astro'] : [`src/pages${page.path}index.astro`, `src/pages${page.path.slice(0, -1)}.astro`];
    assert.ok(candidates.some((file) => existsSync(resolve(root, file))), `${key} has no source file: ${candidates.join(' or ')}`);
  }
});

test('titles are 15 to 60 characters and unique; descriptions are 60 to 155 and unique', () => {
  const titles = new Set();
  const descriptions = new Set();
  for (const [key, page] of entries) {
    assert.ok(page.title.length >= 15 && page.title.length <= 60, `${key} title is ${page.title.length} characters: ${page.title}`);
    assert.ok(page.description.length >= 60 && page.description.length <= 155, `${key} description is ${page.description.length} characters`);
    assert.ok(!titles.has(page.title), `${key} repeats a title`);
    assert.ok(!descriptions.has(page.description), `${key} repeats a description`);
    titles.add(page.title);
    descriptions.add(page.description);
  }
});

test('the service a page names is one of the enquiry dialog options', () => {
  for (const [key, page] of entries) {
    if (page.service !== undefined) assert.ok(options.includes(page.service), `${key}: "${page.service}" is not an option`);
  }
  assert.equal(new Set(options).size, options.length, 'the dropdown repeats an option');
});

test('every service the home brief sentence can send is an enquiry dialog option, and its parts line up', () => {
  assert.ok(brief.needs.length > 0 && brief.when.length > 0, 'the sentence has nothing to choose from');
  for (const need of brief.needs) {
    const choices = brief.what[need.key];
    assert.ok(choices && choices.length > 0, `"${need.key}" has no choices`);
    assert.ok(need.label && need.prep, `"${need.key}" needs a label and a preposition`);
    for (const choice of choices) {
      assert.ok(options.includes(choice.service), `"${choice.label}" sends "${choice.service}", which is not a dialog option`);
      assert.ok(!/[.!?]$/.test(choice.label), `"${choice.label}" ends a sentence the sentence has not finished`);
    }
  }
  for (const key of Object.keys(brief.what)) assert.ok(brief.needs.some((need) => need.key === key), `"${key}" has choices but no need`);
});

test('navigation, footer, parents and intent lists name real pages', () => {
  const known = new Set(Object.keys(pages));
  const named = [...nav, ...footerGroups.flatMap((g) => g.keys), ...intentGroups.flatMap((g) => g.keys), ...Object.keys(parentOf), ...Object.values(parentOf)];
  for (const key of named) assert.ok(known.has(key), `${key} is not a page`);
  for (const key of nav) assert.ok(pages[key].label.length > 0, `${key} needs a label`);
});

test('every page in an intent list says what the visitor needs, and in a sentence they would use', () => {
  for (const key of intentGroups.flatMap((g) => g.keys)) {
    const page = pages[key];
    assert.ok(page.intent && page.intent.length >= 12, `${key} needs an intent`);
    assert.ok(page.summary && page.summary.length >= 30, `${key} needs a summary`);
  }
});

test('the company facts are the published ones', () => {
  assert.equal(company.email, 'admin@conpriquo-solutions.in');
  assert.equal(company.phoneHref, '+919739172525');
  assert.equal(company.address.locality, 'Belagavi');
  assert.equal(company.address.region, 'Karnataka');
  assert.equal(company.url, 'https://conpriquo-solutions.in');
});

// ------------------------------------------------------------------ the house rules for copy

// U+2013 and U+2014 are written as code points so this file keeps the rule it checks.
const DASH = new RegExp(`[${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`);
const DASH_FILES = [...SOURCE, ...filesUnder('tools', ['.mjs']), ...filesUnder('tests', ['.mjs']), 'public/site.webmanifest', 'README.md', 'package.json'].filter((path) => existsSync(resolve(root, path)));

test('no em dash or en dash in any source, tool, test or text file', () => {
  const found = DASH_FILES.filter((path) => DASH.test(read(path)));
  assert.deepEqual(found, [], `these files use an em or en dash: ${found.join(', ')}`);
});

test('American English spellings throughout', () => {
  const found = [];
  for (const path of [...SOURCE, 'README.md'].filter((p) => existsSync(resolve(root, p)))) {
    read(path)
      .split('\n')
      .forEach((line, i) => {
        const hit = line.match(BRITISH_IN_SOURCE);
        if (hit) found.push(`${path}:${i + 1} "${hit[0]}"`);
      });
  }
  assert.deepEqual(found, []);
});

test('the words a visitor reads say "inquiry" and "checked", never "enquiry" or "ticked"', () => {
  // The code keeps the name Enquiry for the dialog, so this reads only what the pages show:
  // the text inside tags and the label, alt and title attributes, not class names or identifiers.
  // The scripts are left out because TypeScript's angle brackets look like tags; the built pages,
  // dialog included, are checked word by word by tools/qa.mjs.
  const found = [];
  for (const path of COPY.filter((p) => !/[\\/]scripts[\\/]/.test(p))) {
    const source = read(path);
    const shown = [
      ...(source.match(/>[^<>{}]*[A-Za-z][^<>{}]*</g) ?? []),
      ...(source.match(/\b(aria-label|alt|title|placeholder|label|text|a|q|note|lead)\s*[:=]\s*(['"`])[^'"`\n]*\2/g) ?? []),
    ].join('\n');
    for (const hit of shown.match(BRITISH_IN_TEXT) ?? []) found.push(`${path}: "${hit}"`);
  }
  assert.deepEqual(found, []);
});

// Words the house voice avoids, and claims the company has not published. A match here is
// either a rewrite or, if it is a real exception, a reason to edit this list on purpose.
const BANNED = [
  [/\bend-to-end\b/i, 'end-to-end'],
  [/\bagile\b/i, 'agile'],
  [/\b(trusted|proven)\b/i, 'trusted or proven'],
  [/\b(world-class|best-in-class|cutting-edge|state-of-the-art|industry-leading|market-leading|next-generation|next-gen)\b/i, 'a superlative'],
  [/\b(seamless|seamlessly|robust|holistic|synerg\w*|game-chang\w*|revolution\w*|transformative|unlock\w*|empower\w*|leverag(e|ed|es|ing))\b/i, 'filler'],
  [/\bfortune\s*(\d+|500|50)/i, 'a Fortune claim'],
  [/\b\d+\s*\+?\s*(years?|clients?|customers?|projects?|consultants?|engineers?|countries|industries|certified|certifications?|partners?)\b/i, 'a number the company has not published'],
  [/\b(award[- ]winning|iso\s*\d{4,5}|soc\s*2|gold partner|platinum partner|certified partner|oracle partner|salesforce partner)\b/i, 'a certification, award or partner tier'],
  [/\b(guarantee[sd]?|within \d+ (hours?|days?)|24\/7|round[- ]the[- ]clock)\b/i, 'a promise of outcome or response time'],
  [/\b(testimonial|trusted by|loved by|used by)\b/i, 'social proof'],
  [/\b(ai-powered|ai powered|powered by ai|ai-driven|ai company|ai solutions?|machine learning|chatgpt)\b/i, 'AI claims'],
];

test('no banned phrases or unpublished claims in any copy', () => {
  const found = [];
  for (const path of COPY) {
    read(path)
      .split('\n')
      .forEach((line, i) => {
        if (/^\s*(\/\/|\*|\/\*|<!--)/.test(line)) return; // comments explain the rules, they are not copy
        for (const [pattern, name] of BANNED) {
          const hit = line.match(pattern);
          if (hit) found.push(`${path}:${i + 1} ${name}: "${hit[0]}"`);
        }
      });
  }
  assert.deepEqual(found, []);
});

test('no PIN code is published, and none belongs to another city', () => {
  const found = COPY.filter((path) => /\b560016\b|\bpin\s*(code)?\s*:?\s*\d{6}\b/i.test(read(path)));
  assert.deepEqual(found, []);
});

test('only the named Terex companies appear as clients', () => {
  const allowed = /terex (proall|fuchs)/i;
  const found = [];
  for (const path of COPY) {
    for (const hit of read(path).match(/terex[^\n<.,;]{0,24}/gi) ?? []) if (!allowed.test(hit)) found.push(`${path}: "${hit.trim()}"`);
  }
  assert.deepEqual(found, []);
});

test('what the two Terex engagements involved is the published wording, kept in one place', () => {
  // These sentences are the company's own, from its website and capabilities deck. Nothing may be
  // added to them (no inferred technology, no outcome), and no page may retype or reword them:
  // every page that shows them reads them from `published` in src/data/site.ts.
  const PINNED = {
    'Terex ProAll': 'Supported a global rollout with automated pricing, system integrations and quoting workflows for sales teams.',
    'Terex Fuchs': 'Configured product rules and dynamic pricing and streamlined quote management.',
  };
  assert.deepEqual(
    Object.fromEntries(published.map((item) => [item.client, item.scope])),
    PINNED,
    'the published wording has changed: if the company has published something new, change this test on purpose',
  );
  const retyped = [];
  for (const path of COPY.filter((p) => p.replaceAll('\\', '/') !== 'src/data/site.ts')) {
    const text = read(path).replace(/\s+/g, ' ');
    for (const [client, scope] of Object.entries(PINNED)) if (text.includes(scope)) retyped.push(`${path} retypes the ${client} wording`);
  }
  assert.deepEqual(retyped, []);
});

test('headings are sentences in the buyer\'s words: no template headings', () => {
  const TEMPLATE = /^\s*(what we do|why choose us|our (services|solutions|approach|story|mission|vision|values|expertise)|who we are|get in touch|we are here to help|welcome to)\b/i;
  const found = [];
  for (const path of COPY) {
    const source = read(path);
    for (const hit of source.matchAll(/<h[1-6][^>]*>([^<{]+)<\/h[1-6]>/g)) if (TEMPLATE.test(hit[1])) found.push(`${path}: "${hit[1].trim()}"`);
    // The small label above a heading is a heading too.
    for (const hit of source.matchAll(/<p class="tag"><b>([^<{]+)<\/b><\/p>/g)) if (TEMPLATE.test(hit[1])) found.push(`${path}: label "${hit[1].trim()}"`);
  }
  assert.deepEqual(found, []);
});

// ------------------------------------------------------------------ assets the rules protect

test('the logo file is exactly the supplied one, in the source and in public', () => {
  const SUPPLIED = '5bad8ebe56785e165cb9b0d8c4678c303b306f17a5e4f04a4f5d959ab3791570';
  for (const path of ['src/assets/brand/conpriquo-solutions-logo.png', 'public/brand/conpriquo-solutions-logo.png']) {
    assert.equal(createHash('sha256').update(readFileSync(resolve(root, path))).digest('hex'), SUPPLIED, `${path} has changed`);
  }
});

test('the social image is 1200 x 630 and the manifest icons exist', () => {
  const png = readFileSync(resolve(root, 'public/og/conpriquo-solutions.png'));
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  const manifest = JSON.parse(read('public/site.webmanifest'));
  assert.ok(manifest.icons.length >= 3);
  for (const icon of manifest.icons) assert.ok(existsSync(resolve(root, 'public', icon.src)), `${icon.src} is missing`);
});

test('no file under src refers to the retired 3D stage or its posters', () => {
  const found = [];
  for (const path of SOURCE) if (/from ['"]three|three\.js|webgl|stage-canvas|posters\//i.test(read(path))) found.push(relative(root, resolve(root, path)));
  assert.deepEqual(found, []);
});
