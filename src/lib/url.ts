/**
 * Every internal link goes through here, so the same source is correct at a domain
 * root (production) and under a sub-path (a GitHub Pages project site).
 */
const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export function href(path: string): string {
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}
