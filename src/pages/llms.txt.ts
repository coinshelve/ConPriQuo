import type { APIRoute } from 'astro';
import { company, footerGroups, pages } from '../data/site';
import { PRODUCTION_ORIGIN as PRODUCTION } from '../lib/origin.mjs';

/**
 * llms.txt: a plain-text outline of the site for answer engines and AI assistants, with
 * the same facts and page descriptions the pages themselves publish. It is generated
 * from src/data/site.ts, so it can never say more than the site does.
 */
export const GET: APIRoute = ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const origin = (site ?? new URL(PRODUCTION)).href.replace(/\/$/, '');
  // A preview copy is not the company's site, so it does not describe it.
  const preview = origin !== PRODUCTION || base !== '';
  const lines = preview
    ? ['# ConPriQuo Solutions', '', 'This is a preview build, not the live website.', '']
    : [
        `# ${company.name}`,
        '',
        '> A technology consulting and IT staffing company serving clients worldwide: digital transformation for quoting, sales and service on Oracle CPQ, Oracle CX and Salesforce, plus specialized IT staffing.',
        '',
        `${company.name} implements, integrates and improves the applications behind quoting, sales and service on Oracle CPQ, Oracle CX and Salesforce, and places specialists on contract and through staff augmentation, for clients globally. Its published Oracle CPQ engagements are for Terex ProAll and Terex Fuchs.`,
        '',
        ...footerGroups.flatMap((group) => [
          `## ${group.heading}`,
          '',
          ...group.keys.map((key) => `- [${pages[key].label}](${origin}${pages[key].path}): ${pages[key].description}`),
          '',
        ]),
        '## Contact',
        '',
        `- Email: ${company.email}`,
        `- Phone: ${company.phoneDisplay}`,
        `- Address: ${company.address.street}, ${company.address.locality}, ${company.address.region}, ${company.address.country}`,
        '',
      ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
