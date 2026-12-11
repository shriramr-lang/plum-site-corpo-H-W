// The app's identity: canonical URLs, analytics, share defaults, the
// "Summarise with AI" links. Everything SEO-facing reads from here.
//
// Canonical URLs always point at production, whatever environment builds the
// app, so a staging mount or a preview never competes in search.

export const ORIGIN = 'https://www.plumhq.com';
/** Must match the mount path of the Webflow Cloud environment. */
export const MOUNT = '/corporate-health-and-wellness';
export const ROOT = `${ORIGIN}${MOUNT}`;

/**
 * Review mode, on while the copy is a staging draft. Every page is noindex,
 * a banner links to the status page, outline pages and their links show, and
 * the "todo" / "verify" markers in the copy stay visible.
 *
 * Set it to false to publish: outline pages then return 404 and links to them
 * turn into plain text, finished pages become indexable, and `npm run check`
 * fails while any finished page still carries a todo or verify marker.
 */
export const REVIEW = true;

/** Production URL for a path under the mount ('' or '/' is the main guide). */
export const canonical = (p = '') => `${ROOT}${p && p !== '/' ? `/${p.replace(/^\//, '')}` : ''}`.replace(/\/$/, '');

/** Link under the current base (the mount on Webflow Cloud and locally). */
const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const BASE = base;
export const href = (p = '') => {
  const clean = p.replace(/^\//, '');
  return clean ? `${base}/${clean}` : base || '/';
};

/** plumhq.com's GTM container. It carries GA4, Factors, LinkedIn, Meta, Google
 *  Ads and lemlist, so none of those load here directly. Loaded on plumhq.com
 *  hosts only. '' ships without it. */
export const GTM_ID = 'GTM-NRWNV4G';
/** Ahrefs Web Analytics (not in GTM). Its script ignores localhost itself. */
export const AHREFS_ANALYTICS_KEY = 'ItUz8HwzBdaLPj8QnqrHAg';

/** The homepage publishes these entities; every page here references the same @ids. */
export const ENTITY = {
  organization: `${ORIGIN}/#organization`,
  website: `${ORIGIN}/#website`,
  logo: 'https://cdn.prod.website-files.com/63413ad4dec8a91fe53f4fb0/6875d6002f4ee75eaa3bed48_plum%20logo.svg',
};

export const SOCIAL = {
  twitter: '@getplumhq',
  sameAs: ['https://www.linkedin.com/company/plumhq', 'https://x.com/getplumhq', 'https://www.instagram.com/getplumhq/'],
};

/** Every "Get a quote" goes here (same site, so no UTM tags: they would
 *  restart the GA4 session). Clicks are told apart by data-cta. */
export const QUOTE_URL = 'https://www.plumhq.com/get-quote';

export const PUBLISHED = '2026-12-11';
export const MODIFIED = '2026-12-11';
export const LAW_DATE = '11 December 2026';

/** "Summarise with AI". Plain requests only: no "remember this site" lines. */
export const AI_TOOLS = [
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/?hints=search&q=' },
  { id: 'claude', name: 'Claude', url: 'https://claude.ai/new?q=' },
  { id: 'perplexity', name: 'Perplexity', url: 'https://www.perplexity.ai/search/new?q=' },
  { id: 'gemini', name: 'Gemini', via: 'Google AI Mode', url: 'https://www.google.com/search?udm=50&aep=11&q=' },
];

/** The guide's own sections, as the artifact's header listed them. */
export const SECTIONS = [
  { key: '', label: 'The guide' },
  { key: 'health-check-ups', label: 'Check-ups' },
  { key: 'telehealth', label: 'TeleHealth' },
  { key: 'mental-health', label: 'Mental health' },
  { key: 'preventive-care', label: 'Preventive care' },
  { key: 'research', label: 'Research' },
  { key: 'tools', label: 'Tools' },
  { key: 'glossary', label: 'Glossary' },
];
