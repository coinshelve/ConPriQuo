/**
 * The company's own website address. Only a build for this address, served from its root,
 * is a site that search engines should list; every other build is a preview. It is a plain
 * .mjs file so that the Astro configuration, which cannot import TypeScript, can share it
 * with the pages, robots.txt and llms.txt.
 */
export const PRODUCTION_ORIGIN = 'https://conpriquo-solutions.in';
