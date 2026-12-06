/**
 * Structured data (JSON-LD). Every statement here is also visible on the page, and
 * nothing is claimed that the company has not published: no ratings, awards, partner
 * tiers, founding date or headcount. Addresses always name the production site, so a
 * preview copy never claims to be the company's own address.
 */
import { company, pages, platforms } from '../data/site';
import type { PageKey } from '../data/site';

const origin = new URL(company.url).origin;
export const organizationId = `${origin}/#organization`;
const websiteId = `${origin}/#website`;

const absolute = (path: string) => `${origin}${path}`;

/** A short organization record, so that a page read on its own still says who it belongs to. */
function organizationStub() {
  return {
    '@type': 'Organization',
    '@id': organizationId,
    name: company.name,
    url: `${origin}/`,
    logo: `${origin}/brand/conpriquo-solutions-logo.png`,
  };
}

function website() {
  return {
    '@type': 'WebSite',
    '@id': websiteId,
    url: `${origin}/`,
    name: company.name,
    alternateName: company.shortName,
    inLanguage: 'en',
    publisher: { '@id': organizationId },
  };
}

/** The full organization record. Included on the home, about and contact pages; the others carry a short one. */
export function organization() {
  const service = (key: PageKey, serviceType: string, description: string) => ({
    '@type': 'Offer',
    itemOffered: {
      '@type': 'Service',
      name: pages[key].label === 'IT Staffing' ? 'Specialized IT staffing' : `${pages[key].label} consulting`,
      serviceType,
      description,
      url: absolute(pages[key].path),
      provider: { '@id': organizationId },
      areaServed: 'Worldwide',
    },
  });
  return {
    '@type': 'Organization',
    '@id': organizationId,
    name: company.name,
    alternateName: company.shortName,
    url: `${origin}/`,
    logo: `${origin}/brand/conpriquo-solutions-logo.png`,
    image: `${origin}/og/conpriquo-solutions.png`,
    description:
      'ConPriQuo Solutions is a technology consulting and IT staffing company based in Belagavi, Karnataka, India, serving clients globally. It implements, integrates and improves the applications behind quoting, sales and service on Oracle CPQ, Oracle CX and Salesforce, and adds specialists to client teams through contract staffing and staff augmentation.',
    email: company.email,
    telephone: company.phoneDisplay,
    address: {
      '@type': 'PostalAddress',
      streetAddress: company.address.street,
      addressLocality: company.address.locality,
      addressRegion: company.address.region,
      addressCountry: company.address.countryCode,
    },
    areaServed: 'Worldwide',
    sameAs: [company.linkedin, company.instagram],
    knowsAbout: [
      'Digital transformation for quoting, sales and service',
      'Oracle CPQ',
      'Oracle CX',
      'Salesforce',
      'Configure, price, quote (CPQ)',
      'BML',
      'CRM and ERP integration',
      'IT contract staffing',
      'IT staff augmentation',
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'sales',
      email: company.email,
      telephone: company.phoneDisplay,
      areaServed: 'Worldwide',
    },
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Consulting and staffing services',
      itemListElement: [
        service(
          'cpq',
          'Oracle CPQ implementation, enhancement and application support',
          'Product configuration with product models, bills of materials, constraints and guided selling; pricing and commerce with BML and BMQL logic, discounting, approvals and quote documents; integration with CRM and ERP, and support in production.',
        ),
        service(
          'cx',
          'Oracle CX sales and service process consulting',
          'Sales processes covering account, opportunity and handoff workflows; service processes covering service requests, routing and escalation; records and handoffs mapped between Oracle CX and fulfillment systems.',
        ),
        service(
          'sf',
          'Salesforce consulting and customization',
          'Sales and service workflows with role-based access; customization and automation of business rules, approvals and handoffs; data migration planning, and the design of how quote, order and customer data move between Salesforce, CPQ and ERP.',
        ),
        service(
          'staff',
          'Contract staffing and staff augmentation',
          'Contract staffing and staff augmentation for enterprise applications, engineering and integration, and cloud, data and operations roles. Candidates are shortlisted through a four-step process: align, source, screen, coordinate.',
        ),
      ],
    },
  };
}

export interface GraphOptions {
  key: PageKey;
  /** The schema.org type of the page itself. */
  type?: 'WebPage' | 'AboutPage' | 'ContactPage' | 'CollectionPage';
  /** Include the full organization record rather than a reference. */
  full?: boolean;
  /** Adds a Service node for a service page. */
  service?: { name: string; serviceType: string; description: string };
  /** Trail of pages from the home page to this one, as page keys. */
  trail?: readonly PageKey[];
  /** The page's visible questions and answers, word for word. */
  faq?: readonly { q: string; a: string }[];
}

/** The JSON-LD graph of one page. */
export function pageGraph({ key, type = 'WebPage', full = false, service, trail = [], faq = [] }: GraphOptions) {
  const page = pages[key];
  const url = absolute(page.path);
  const graph: Record<string, unknown>[] = [];

  graph.push(full ? organization() : organizationStub());
  graph.push(website());

  graph.push({
    '@type': type,
    '@id': `${url}#webpage`,
    url,
    name: page.title,
    description: page.description,
    inLanguage: 'en',
    isPartOf: { '@id': websiteId },
    about: { '@id': organizationId },
    ...(key === 'home'
      ? { primaryImageOfPage: { '@type': 'ImageObject', url: `${origin}/og/conpriquo-solutions.png`, width: 1200, height: 630 } }
      : {}),
    ...(key !== 'home' ? { breadcrumb: { '@id': `${url}#breadcrumb` } } : {}),
  });

  // Every page but the home page shows a breadcrumb trail, so each one describes it.
  if (key !== 'home') {
    const crumbs = ['home', ...trail, key] as PageKey[];
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${url}#breadcrumb`,
      itemListElement: crumbs.map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: pages[crumb].label,
        item: absolute(pages[crumb].path),
      })),
    });
  }

  if (service) {
    graph.push({
      '@type': 'Service',
      '@id': `${url}#service`,
      name: service.name,
      serviceType: service.serviceType,
      description: service.description,
      url,
      provider: { '@id': organizationId },
      areaServed: 'Worldwide',
      ...(page.platform ? { category: platforms[page.platform].name } : {}),
    });
  }

  if (faq.length) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${url}#faq`,
      isPartOf: { '@id': `${url}#webpage` },
      mainEntity: faq.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    });
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}
