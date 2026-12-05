/**
 * Shared by the tools in this folder: find a locally installed Chromium-based browser
 * and launch it headless (nothing is downloaded).
 */
import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

export function findBrowser() {
  const executablePath = CANDIDATES.find((p) => existsSync(p));
  if (!executablePath) {
    console.error('No Chrome or Edge found. Set CHROME_PATH to a Chromium-based browser.');
    process.exit(2);
  }
  return executablePath;
}

/** Launches the browser headless, with a fixed color profile so captures match on any machine. */
export function launch() {
  return puppeteer.launch({ executablePath: findBrowser(), headless: true, args: ['--hide-scrollbars', '--force-color-profile=srgb'] });
}

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Reads `--name value` from the command line. */
export function option(name, fallback) {
  const args = process.argv.slice(2);
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : fallback;
}

export const flag = (name) => process.argv.slice(2).includes(`--${name}`);

/**
 * Scrolls the page from top to bottom and back so that images set to load lazily are
 * fetched before a full-page capture or an image check.
 */
export async function loadEverything(page) {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.round(window.innerHeight * 0.8));
    for (let y = 0; y <= document.documentElement.scrollHeight; y += step) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    await Promise.all(Array.from(document.images).map((img) => (img.complete ? null : img.decode().catch(() => {}))));
  });
}
