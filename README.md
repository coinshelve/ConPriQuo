# ConPriQuo Solutions website

The website for [ConPriQuo Solutions](https://conpriquo-solutions.in/): Oracle CPQ, Oracle CX and
Salesforce consulting, and specialized IT staffing, from Belagavi, India.

It is a static site of seventeen pages, built to be read: no 3D and no scroll-driven animation. The
home page is the brand page and opens on the sale line, an interactive map of a typical sale (a quote travels from Oracle CX and Salesforce through Oracle CPQ to the client's order system, with IT Staffing underneath) that is a complete drawing without scripting. The other pages are organized by what a buyer arrives needing (a project to deliver, or a role to
fill), and each one explains its subject with a drawing made for it in HTML and SVG. There is no
blog.

## Stack

| Concern | Choice | Why |
| --- | --- | --- |
| Site | [Astro](https://astro.build/) 7, static output | Every page is plain HTML; the scripts are the menu, the strip of sibling pages, the enquiry dialog, the home page's sale line and brief sentence, and a scroll reveal |
| Type | Anek Latin and Martian Mono, self-hosted variable fonts (SIL OFL) | `src/assets/fonts/`, licenses alongside |
| Styling | Hand-written CSS with design tokens, a light theme with a few navy bands, and one accent per service | `src/styles/global.css` |
| Drawings | Inline SVG and HTML/CSS, one per idea | `src/components/figures/` |

There is no framework runtime, no animation library, no CSS framework and no third-party request.

## Commands

```sh
npm install
npm run dev          # http://localhost:4321
npm run build        # static site in dist/
npm run preview      # serve dist/ locally
npm run check        # Astro and TypeScript diagnostics
npm test             # content and structure rules, read from the source files
npm run qa           # automated checks of every page against a running preview (tools/qa.mjs)
npm run qa:endpoint  # the enquiry form posting to a form endpoint, against a local stand-in
```

Node 22.23 or newer is required.

## The pages

`src/data/site.ts` is the single source of the company facts and of the site's pages: each page's
path, label, title, description, service line and the enquiry option that matches it. Navigation,
footer, breadcrumbs, sitemap, structured data and the tests all read it, so a page is added there
first.

| Path | Page |
| --- | --- |
| `/` | Home |
| `/services/` | Services: two ways to work, by need and by platform |
| `/oracle-cpq/` | Oracle CPQ |
| `/oracle-cpq/implementation/` | Implementing Oracle CPQ |
| `/oracle-cpq/bml-and-configuration/` | BML scripting and configuration modeling |
| `/oracle-cpq/integration/` | Connecting CPQ to CRM and ERP |
| `/oracle-cpq/support/` | Support and enhancements for a live CPQ |
| `/oracle-cx/` | Oracle CX |
| `/salesforce/` | Salesforce |
| `/it-staffing/` | IT staffing |
| `/it-staffing/oracle-cpq-consultants/` | Hiring Oracle CPQ consultants |
| `/case-studies/` | Case studies: Terex ProAll and Terex Fuchs |
| `/how-we-work/` | How projects and shortlists run |
| `/about/` | About |
| `/contact/` | Contact |
| `/privacy-policy/` | Privacy policy |

## How a page is put together

```
src/
  pages/                  one folder per page; robots.txt.ts and llms.txt.ts write the crawler files
  layouts/
    Base.astro            document head, fonts, social metadata, robots and canonical rules
    Page.astro            header, main, footer and the enquiry dialog around a page
  data/site.ts            company facts, pages, navigation, intent lists, enquiry services
  lib/
    url.ts                href(): internal links that respect the deployment's base path
    schema.ts             JSON-LD for a page: organization, breadcrumbs, FAQ, service
  components/
    Header, Footer, Crumbs, SubNav, Masthead     the frame and the title block of each page
    Ledger, IntentRows, Process, Faq, Closing    the patterns a page is written with
    Figure.astro          the frame with corner marks that every drawing sits in
    figures/              the drawings: quote lifecycle, product model, field map, shortlist, phases, rails
    Lattice.astro         a still hexagon lattice behind page openings and navy bands
    SaleLine.astro        the home page's interactive map of a sale (behavior in scripts/saleline.ts)
    Enquiry.astro         the enquiry form, as a modal dialog
  scripts/                chrome.ts (menu, sibling-page strip), enquiry.ts (dialog), saleline.ts (home banner),
                          brief.ts (home closing sentence), reveal.ts (scroll reveal), main.ts
  styles/global.css       tokens and every shared pattern
tools/                    asset, screenshot and QA scripts
tests/                    content and structure tests
```

### Design system

- Two themes, defined as semantic tokens: light is the default and applies from `:root` (navy ink on
  white and a cool tint); wrapping a region in `.theme-dark` switches the same tokens to white text
  on navy. Navy is kept for the few bands that need weight: the footer's name band and the sale
  line's board. The dialog is light with a navy side panel. Magenta, cyan and orange are marks
  (dots, bars, strokes), never text on white.
- Each service line has one accent, taken from the logo's dots: Oracle CPQ magenta, Oracle CX
  orange, Salesforce cyan, IT Staffing ink. A page sets it with `accent-cpq`, `accent-cx`,
  `accent-sf` or `accent-staff`, and its tags, rules and drawings follow.
- Pages are written in a few repeated patterns that read like a specification sheet: a masthead
  with an "at a glance" block, ledgers, intent rows, a legend beside a drawing, a process rail,
  questions and answers, and a closing statement with one action.
- A drawing has a number and a caption, uses numbered marks with the explanation in a plain HTML
  legend, and says what it illustrates when it is an example.
- The home page is the exception to those patterns. Its parts are a map (the sale line), a
  redlined paragraph, the two published engagements, a place band and a closing sentence the
  visitor completes, so that the brand page does not read like the pages under it.

### The enquiry dialog

Every call to action opens one form, a modal dialog: `src/components/Enquiry.astro` holds the
markup and `src/scripts/enquiry.ts` the behavior. Any element with a `data-enquiry` attribute opens
it. Each one is an ordinary `mailto:` link, so it still works when the script does not run. Two
optional attributes prepare the form: `data-enquiry-service` selects a service (it must be an exact
option from `enquiry.services` in `site.ts`, which the tests and QA check) and `data-enquiry-note`
fills the requirement field when it is empty. The form asks for a service, a name, a phone number
and a business email; the requirement is optional. Errors are shown beside each field and
announced, and focus returns to the element that opened the dialog when it closes. At narrow widths
the dialog fills the screen.

How a request is delivered is decided at build time by `PUBLIC_FORM_ENDPOINT`:

| `PUBLIC_FORM_ENDPOINT` | What happens on submit |
| --- | --- |
| Set to a URL | The request is sent to that URL as a JSON `POST` with the fields `service`, `name`, `phone`, `email`, `requirement`, `page` and `subject`. The dialog reports success only when the endpoint answers with a success status; otherwise it shows the email address and phone number. |
| Not set | There is no server to receive anything, so the request is handed to the visitor's own email app as a ready-to-send message (a `mailto:` link). The page cannot know whether that app opened, so the dialog does not say the request was sent: it says a message should be open, and offers to open it again, copy the details, or call. Nothing is transmitted or stored by the page. |

```sh
PUBLIC_FORM_ENDPOINT=https://forms.example.com/your-form npm run build
```

Some form services identify the form by a public key sent with each request instead of by the URL.
Set `PUBLIC_FORM_ACCESS_KEY` as well and it is sent as `access_key`. The contact page and the
privacy policy describe whichever delivery the build uses. The email link is kept to 1900
characters, because some mail handlers cut off longer ones; a very long requirement is shortened in
the link and the dialog says so. `npm run qa:endpoint` builds a copy with a stand-in endpoint on the
local machine and sends accepted, refused, slow and unanswered requests through the real dialog.

### Progressive enhancement

| Situation | Result |
| --- | --- |
| No JavaScript | Every page complete; the menu opens as a native `<details>`; every call to action is a direct email link; the sale line is a complete static drawing |
| `prefers-reduced-motion: reduce` | The dialog opens without a transition; the sale line does not play by itself (a Next stop button steps through it); the redlined paragraph and the scroll reveal show their final state |
| Small screens | Drawings that need width have a tall version; the sale line becomes a timeline; the dialog fills the screen |

## Brand assets

The logo is used exactly as supplied: `src/assets/brand/conpriquo-solutions-logo.png` is the
original file, resized only by the build and kept as lossless PNG so its four colors stay exact. A
test holds its checksum. The logo's mark is never redrawn; the site's own drawings use plain
hexagon lattices, dots and bars.

```sh
npm run assets     # favicon, app icons, web manifest, social preview image
```

## Tools

These are development tools and are not needed to build the site. They share
`tools/lib/browser.mjs`, which finds a Chrome or Edge already installed on the machine
(`CHROME_PATH` overrides the lookup) and launches it headless.

- `tools/qa.mjs` checks every page of a running build: clean loads with no third-party requests,
  the outline, copy rules, titles, descriptions, canonical and social tags, structured data
  against visible text, images, links (every internal link must resolve and every page must be
  linked from another), enquiry links, robots and sitemap, axe accessibility rules at desktop and
  phone width, overflow at eight widths, the enquiry dialog from open to close, no JavaScript,
  reduced motion and loading metrics. Run `npm run build && npm run preview` first, and use
  `--only` and `--pages` to narrow a run.
- `tools/qa-endpoint.mjs` checks the enquiry dialog's form-endpoint mode.
- `tools/tour.mjs` captures every page as one full-length image at desktop, tablet and phone sizes.
- `tools/shot.mjs` takes exact-size screenshots for visual QA, for example:

  ```sh
  node tools/shot.mjs --url http://127.0.0.1:4321/services/ --out shots/phone --width 390 --height 844 --mobile --full
  ```

- `tools/brand-assets.mjs` builds the favicon and app icons from the logo's own mark, lifted pixel
  for pixel from the original file. `tools/og-image.mjs` renders the 1200 x 630 social preview.

## Deployment

`npm run build` produces a fully static site in `dist/` that can be served by any static host.

The canonical URL and the sitemap use `https://conpriquo-solutions.in` by default. To build for
another origin or for a sub-path (for example a GitHub Pages project site), set two variables.
`SITE_BASE` may be written `ConPriQuo`, `/ConPriQuo` or `/ConPriQuo/`.

```sh
SITE_URL=https://coinshelve.github.io SITE_BASE=ConPriQuo npm run build
```

In PowerShell:

```powershell
$env:SITE_URL = 'https://coinshelve.github.io'; $env:SITE_BASE = 'ConPriQuo'; npm run build
```

Git Bash on Windows rewrites a value that starts with a slash into a drive path; the build stops
with an explanation if that happens, so leave the leading slash off there.

A build for any address other than the production one is a preview: it is marked
`noindex, nofollow`, its canonical URL and structured data still name the production site, it has
no sitemap and its `robots.txt` asks crawlers to stay out, so it cannot compete with the real site
in search. `llms.txt` follows the same rule: on the production build it is a plain-text outline of
the site (the company's facts and each page's own description, read from `src/data/site.ts`, so it
can never say more than the site does), and on a preview it only says it is a preview.

### GitHub Pages

`.github/workflows/deploy-pages.yml` runs on every push to `main`: it installs, type-checks, runs
the tests, builds, and commits the result on top of the `gh-pages` branch, which GitHub Pages
serves. The branch is never force-pushed. Until a custom domain is attached, the deployment is a
preview at `https://coinshelve.github.io/ConPriQuo/`.

Three optional repository variables control the build (Settings > Secrets and variables >
Actions > Variables):

| Variable | Effect |
| --- | --- |
| `CUSTOM_DOMAIN` | For example `conpriquo-solutions.in`. The site is built for that domain at the root, a `CNAME` file is published, and the site becomes the indexable production site. Set it only after the domain's DNS points at GitHub Pages. |
| `PUBLIC_FORM_ENDPOINT` | URL that receives enquiries as a JSON `POST`. |
| `PUBLIC_FORM_ACCESS_KEY` | Public key for form services that ask for one. |

### Vercel

`.github/workflows/deploy-vercel.yml` deploys every push to `main` to Vercel through the Vercel
command line. It needs one repository secret, `VERCEL_TOKEN`; until that exists it does nothing and
says so. Vercel builds with the settings in `vercel.json` (framework preset Astro). No environment
variables are required: `astro.config.mjs` reads the address from Vercel. A deployment on the
project's `vercel.app` address is a noindex preview; once `conpriquo-solutions.in` is added to the
project under Settings > Domains and a new deployment is made, the same build becomes the
indexable production site with its sitemap.

### The production domain

`conpriquo-solutions.in` is not served from this repository. As of November 2026 it is a WordPress
site behind Cloudflare. Putting this site on that domain is a hosting decision with two routes: add
the domain to the Vercel project and point its DNS there, or point the DNS at GitHub Pages and set
`CUSTOM_DOMAIN`. Either way the whole domain becomes this static site.

## Content rules

`src/data/site.ts` holds the company facts. Everything on the site restates what ConPriQuo has
published itself. Do not add certifications, partner tiers, client logos, metrics, years of
experience or testimonials unless the company can document them. The only clients named are
Terex ProAll and Terex Fuchs, as in the company's own published case descriptions.

House style for visible copy, which `npm test` and `npm run qa` enforce where they can:

- No em dashes or en dashes.
- American spelling, matching the company's own material (customization, fulfillment, prioritize).
- Headings say something specific. No "What We Do", "Why Choose Us" or similar.
- No filler or unpublished claims: no "end-to-end", "agile", "trusted", "proven", superlatives,
  response-time promises or invented figures.
- Oracle and Salesforce are named descriptively ("Oracle CPQ consulting"), never as a claim of
  partnership or certification.
