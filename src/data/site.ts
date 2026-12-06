/**
 * Single source of company facts and of the site's pages. Everything here is taken from
 * ConPriQuo's own published material (its website and capabilities deck). Do not add
 * claims that the company has not published: no certifications, partner tiers, client
 * counts, client logos, years of experience or metrics.
 */
import { PRODUCTION_ORIGIN } from '../lib/origin.mjs';

export const company = {
  name: 'ConPriQuo Solutions',
  shortName: 'ConPriQuo',
  url: PRODUCTION_ORIGIN,
  email: 'admin@conpriquo-solutions.in',
  mailto: 'mailto:admin@conpriquo-solutions.in',
  phoneDisplay: '+91 97391 72525',
  phoneHref: '+919739172525',
  address: {
    street: 'Plot No. 13, 6th Cross, Ujwal Nagar',
    locality: 'Belagavi',
    region: 'Karnataka',
    country: 'India',
    countryCode: 'IN',
  },
  linkedin: 'https://www.linkedin.com/company/conpriquo-solutions',
  instagram: 'https://www.instagram.com/conpriquo_solutions/',
} as const;

/**
 * The social profiles shown as logos in the footer. A profile appears only when it has an
 * address, so a logo never leads nowhere. Facebook, X and YouTube are ready: paste the
 * address of each profile into `url` and its logo shows.
 */
export const social: readonly { key: 'linkedin' | 'instagram' | 'facebook' | 'x' | 'youtube'; label: string; url: string }[] = [
  { key: 'linkedin', label: 'LinkedIn', url: company.linkedin },
  { key: 'instagram', label: 'Instagram', url: company.instagram },
  { key: 'facebook', label: 'Facebook', url: '' },
  { key: 'x', label: 'X', url: '' },
  { key: 'youtube', label: 'YouTube', url: '' },
];

/**
 * The four service lines, each with the logo dot that stands for it everywhere on the
 * site: in navigation, in lists, and as the accent of its pages and drawings.
 */
export type Platform = 'cpq' | 'cx' | 'sf' | 'staff';

export const platforms: Record<Platform, { name: string; color: string }> = {
  cpq: { name: 'Oracle CPQ', color: 'var(--magenta)' },
  cx: { name: 'Oracle CX', color: 'var(--orange)' },
  sf: { name: 'Salesforce', color: 'var(--cyan)' },
  staff: { name: 'IT Staffing', color: 'var(--ink)' },
};

export interface PageInfo {
  /** Root-relative path with a trailing slash. Run it through href() before rendering. */
  path: string;
  /** Short name for navigation, breadcrumbs and links. */
  label: string;
  platform: Platform | null;
  /** The document title: 60 characters or fewer. */
  title: string;
  /** The meta description: 155 characters or fewer. */
  description: string;
  /** What a visitor says when they arrive needing this, as an action. */
  intent?: string;
  /** One sentence for lists and related links. */
  summary?: string;
  /** The enquiry dialog's service option that matches this page. */
  service?: string;
}

export const pages = {
  home: {
    path: '/',
    label: 'Home',
    platform: null,
    title: 'ConPriQuo Solutions | Technology Consulting and IT Staffing',
    description:
      'Digital transformation for quoting, sales and service on Oracle CPQ, Oracle CX and Salesforce, plus IT staffing, for clients worldwide.',
  },
  services: {
    path: '/services/',
    label: 'Services',
    platform: null,
    title: 'Oracle CPQ, Oracle CX, Salesforce and IT Staffing Services',
    description:
      'Find the ConPriQuo service you need: Oracle CPQ implementation, BML, integration and support, Oracle CX, Salesforce and IT staffing.',
  },
  ai: {
    path: '/ai-in-quoting-and-sales/',
    label: 'AI in quoting and sales',
    platform: null,
    title: 'AI in Oracle CPQ, Oracle CX and Salesforce | ConPriQuo',
    description:
      'The AI features Oracle and Salesforce now include for quoting and sales, and how ConPriQuo helps you choose, set up and test them.',
    intent: 'Use AI in quoting and sales',
    summary: 'The AI features Oracle and Salesforce now include for quoting and selling, and how to choose and test them.',
  },
  cpq: {
    path: '/oracle-cpq/',
    label: 'Oracle CPQ',
    platform: 'cpq',
    title: 'Oracle CPQ Consulting Services | ConPriQuo',
    description:
      'Oracle CPQ consulting from Belagavi, India: implementation, BML and configuration, CRM and ERP integration, and support after launch.',
    summary: 'Product configuration, pricing and commerce, integration and support, for companies that sell complex products.',
    service: 'Oracle CPQ implementation',
  },
  cpqImplementation: {
    path: '/oracle-cpq/implementation/',
    label: 'Implementation',
    platform: 'cpq',
    title: 'Oracle CPQ Implementation Services | ConPriQuo',
    description:
      'Oracle CPQ implementation: product models, rules, BML and BMQL pricing, approvals and quote documents, delivered in phases with agreed acceptance criteria.',
    intent: 'Implement Oracle CPQ',
    summary: 'Product models, rules, pricing, approvals and quote documents, built in phases and handed over.',
    service: 'Oracle CPQ implementation',
  },
  cpqBml: {
    path: '/oracle-cpq/bml-and-configuration/',
    label: 'BML and configuration',
    platform: 'cpq',
    title: 'Oracle CPQ BML Scripting and Configuration | ConPriQuo',
    description:
      'Oracle CPQ BML scripting and configuration modeling: attribute-driven product models, constraint and recommendation rules, and guided selling.',
    intent: 'Model products and rules in BML',
    summary: 'Attribute-driven product models, constraint and recommendation rules, and guided selling.',
    service: 'Oracle CPQ BML scripting or configuration modeling',
  },
  cpqIntegration: {
    path: '/oracle-cpq/integration/',
    label: 'Integration',
    platform: 'cpq',
    title: 'Oracle CPQ Integration with CRM and ERP | ConPriQuo',
    description:
      'Connect Oracle CPQ to your CRM, ERP and pricing systems. We design how quote, order and customer data move between them.',
    intent: 'Connect quotes to CRM and ERP',
    summary: 'Oracle CPQ connected to your CRM, ERP and enterprise pricing systems.',
    service: 'Oracle CPQ integration with CRM or ERP',
  },
  cpqSupport: {
    path: '/oracle-cpq/support/',
    label: 'Support and enhancements',
    platform: 'cpq',
    title: 'Oracle CPQ Support and Enhancements | ConPriQuo',
    description:
      'Oracle CPQ support after launch: production troubleshooting, performance tuning and enhancement releases for live implementations.',
    intent: 'Support and improve a live CPQ',
    summary: 'Production troubleshooting, performance tuning and enhancement releases.',
    service: 'Oracle CPQ enhancements or support',
  },
  cx: {
    path: '/oracle-cx/',
    label: 'Oracle CX',
    platform: 'cx',
    title: 'Oracle CX Consulting for Sales and Service | ConPriQuo',
    description:
      'Oracle CX consulting: account, opportunity and handoff workflows, service requests, routing and escalation, and records mapped to your enterprise systems.',
    intent: 'Improve sales and service in Oracle CX',
    summary: 'Account, opportunity, handoff and service workflows built around how your teams work.',
    service: 'Oracle CX consulting',
  },
  sf: {
    path: '/salesforce/',
    label: 'Salesforce',
    platform: 'sf',
    title: 'Salesforce Consulting and Implementation | ConPriQuo',
    description:
      'Salesforce consulting: lead, opportunity and case processes with role-based access, automation, data migration planning, and CPQ and ERP integration.',
    intent: 'Build Salesforce around your process',
    summary: 'Lead, opportunity and case processes, automation, data migration planning and CPQ or ERP integration.',
    service: 'Salesforce consulting',
  },
  staff: {
    path: '/it-staffing/',
    label: 'IT Staffing',
    platform: 'staff',
    title: 'IT Contract Staffing and Staff Augmentation | ConPriQuo',
    description:
      'Specialized IT staffing: contract staffing and staff augmentation for enterprise applications, engineering and integration, cloud, data and operations.',
    intent: 'Add specialists to your team',
    summary: 'Contract staffing and staff augmentation across enterprise applications, engineering, cloud, data and operations.',
    service: 'Staff augmentation for an existing team',
  },
  cpqConsultants: {
    path: '/it-staffing/oracle-cpq-consultants/',
    label: 'Oracle CPQ consultants',
    platform: 'staff',
    title: 'Hire Oracle CPQ Consultants and BML Developers | ConPriQuo',
    description:
      'Hire Oracle CPQ consultants and BML developers on contract. We agree the must-have skills first, then source, screen and shortlist against them.',
    intent: 'Hire an Oracle CPQ consultant',
    summary: 'Oracle CPQ consultants and BML developers, shortlisted against your must-have skills.',
    service: 'Oracle CPQ consultant or BML developer',
  },
  caseStudies: {
    path: '/case-studies/',
    label: 'Case Studies',
    platform: 'cpq',
    title: 'CPQ Case Studies: Terex ProAll and Terex Fuchs | ConPriQuo',
    description:
      'Two Oracle CPQ engagements: a global rollout for Terex ProAll and an implementation for Terex Fuchs, with what the work involved.',
    summary: 'A global rollout for Terex ProAll and an implementation for Terex Fuchs.',
    service: 'Oracle CPQ implementation',
  },
  howWeWork: {
    path: '/how-we-work/',
    label: 'How we work',
    platform: null,
    title: 'How We Deliver Projects and Build Shortlists | ConPriQuo',
    description:
      'How a ConPriQuo project runs, from Discover to Handover, and how a staffing shortlist is built: Align, Source, Screen, Coordinate.',
    summary: 'Four phases for a project and four steps for a shortlist, each with something you can check.',
  },
  about: {
    path: '/about/',
    label: 'About',
    platform: null,
    title: 'About ConPriQuo Solutions | Belagavi, India',
    description:
      'ConPriQuo Solutions is a technology consulting and IT staffing company in Belagavi, India: Oracle CPQ, Oracle CX and Salesforce, for clients worldwide.',
  },
  contact: {
    path: '/contact/',
    label: 'Contact',
    platform: null,
    title: 'Contact ConPriQuo Solutions | Projects and Specialists',
    description:
      'Contact ConPriQuo Solutions in Belagavi, India. Send a project brief or the skills your team needs, by form, email or phone.',
  },
  privacy: {
    path: '/privacy-policy/',
    label: 'Privacy Policy',
    platform: null,
    title: 'Privacy Policy | ConPriQuo Solutions',
    description:
      'How this website handles your data: no cookies and no analytics, and how the details you enter in an inquiry are used.',
  },
} as const satisfies Record<string, PageInfo>;

export type PageKey = keyof typeof pages;

/** The header's navigation, in order. */
export const nav: readonly PageKey[] = ['services', 'cpq', 'cx', 'sf', 'staff', 'caseStudies', 'about'];

/** Pages that sit under another page, so that the parent shows as current in the header. */
export const parentOf: Partial<Record<PageKey, PageKey>> = {
  cpqImplementation: 'cpq',
  cpqBml: 'cpq',
  cpqIntegration: 'cpq',
  cpqSupport: 'cpq',
  cpqConsultants: 'staff',
  ai: 'services',
};

/** The footer's link groups. */
export const footerGroups: readonly { heading: string; keys: readonly PageKey[] }[] = [
  { heading: 'Consulting', keys: ['cpq', 'cpqImplementation', 'cpqBml', 'cpqIntegration', 'cpqSupport', 'cx', 'sf'] },
  { heading: 'Staffing', keys: ['staff', 'cpqConsultants'] },
  { heading: 'Company', keys: ['services', 'ai', 'caseStudies', 'howWeWork', 'about', 'contact', 'privacy'] },
];

/** What visitors arrive needing, in two groups. The home and services pages list these. */
export const intentGroups: readonly { label: string; keys: readonly PageKey[] }[] = [
  { label: 'A project to deliver', keys: ['cpqImplementation', 'cpqBml', 'cpqIntegration', 'cpqSupport', 'cx', 'sf'] },
  { label: 'A role to fill', keys: ['cpqConsultants', 'staff'] },
];

/**
 * The enquiry dialog's service dropdown. Each option is a request a buyer actually
 * arrives with, in the words they would use, grouped by the two ways of working.
 * Every page's `service` above must be one of these options.
 */
export const enquiry = {
  services: [
    {
      label: 'Consulting',
      options: [
        'Oracle CPQ implementation',
        'Oracle CPQ BML scripting or configuration modeling',
        'Oracle CPQ integration with CRM or ERP',
        'Oracle CPQ enhancements or support',
        'Oracle CX consulting',
        'Salesforce consulting',
      ],
    },
    {
      label: 'Staffing',
      options: [
        'Oracle CPQ consultant or BML developer',
        'Contract specialists: Oracle CX, Salesforce, ERP or CRM',
        'Contract specialists: engineering, cloud or data',
        'Staff augmentation for an existing team',
      ],
    },
    {
      label: 'Other',
      options: ['Something else, or not sure yet'],
    },
  ],
} as const;


/**
 * The home page's "write your brief" sentence: "I need a project delivered on Oracle CPQ,
 * starting this quarter." Every choice names one of the enquiry options above, so the
 * sentence a visitor builds opens the enquiry dialog with the right service selected and the
 * sentence itself as the requirement. A test checks that every service here is a real option.
 */
export const brief = {
  needs: [
    { key: 'project', label: 'a project delivered', prep: 'on' },
    { key: 'role', label: 'a role filled', prep: 'for' },
  ],
  what: {
    project: [
      { label: 'Oracle CPQ', service: 'Oracle CPQ implementation' },
      { label: 'Oracle CX', service: 'Oracle CX consulting' },
      { label: 'Salesforce', service: 'Salesforce consulting' },
      { label: 'Oracle CPQ with CRM or ERP', service: 'Oracle CPQ integration with CRM or ERP' },
      { label: 'something else', service: 'Something else, or not sure yet' },
    ],
    role: [
      { label: 'Oracle CPQ or BML', service: 'Oracle CPQ consultant or BML developer' },
      { label: 'Oracle CX, Salesforce, ERP or CRM', service: 'Contract specialists: Oracle CX, Salesforce, ERP or CRM' },
      { label: 'engineering, cloud or data', service: 'Contract specialists: engineering, cloud or data' },
      { label: 'an existing team', service: 'Staff augmentation for an existing team' },
    ],
  },
  when: ['as soon as possible', 'this quarter', 'later this year', 'once we have a plan'],
} as const;

/**
 * The two Oracle CPQ engagements the company has published, in the words of its own
 * capabilities deck. Every page that shows them takes the wording from here, so a
 * correction is made once. Add nothing to either description.
 */
export const published = [
  {
    client: 'Terex ProAll',
    kind: 'Oracle CPQ rollout',
    scope: 'Supported a global rollout with automated pricing, system integrations and quoting workflows for sales teams.',
  },
  {
    client: 'Terex Fuchs',
    kind: 'Oracle CPQ implementation',
    scope: 'Configured product rules and dynamic pricing and streamlined quote management.',
  },
] as const;
