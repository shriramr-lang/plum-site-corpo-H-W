// The guide's content, as scripts/import-artifact.mjs wrote it: page data in
// src/data, page bodies in src/content/pages, Markdown in src/content/md.
import pagesJson from '../data/pages.json';
import homeJson from '../data/home.json';
import { BASE, REVIEW, SECTIONS } from './site';

export interface Crumb { label: string; path: string; hash: string }
export interface Faq { q: string; a: string }
export interface Page {
  path: string; id: string; title: string; h1: string; h1Text: string; description: string;
  meta: string; lede: string; crumbs: Crumb[]; sections: { id: string; label: string }[];
  status: 'full' | 'outline'; statusLabel: string; level: string; part: string; phase: string;
  section: string; minutes: number; words: number; faq: Faq[];
}
export const pages = pagesJson as Page[];
export const home = homeJson as unknown as {
  title: string; description: string; h1: string; h1Text: string; lede: string; meta: string;
  stats: { value: string; label: string; source: string }[]; figcaption: string;
  cards: { color: string; path: string; title: string; text: string; small: string }[];
  toc: { id: string; label: string; part: number | null; name: string }[];
  faq: Faq[]; words: number; minutes: number;
  parts: { part: string; id: string; title: string; level: string; statusLabel: string; phase: string; hash: string }[];
  staging: { part?: string; id?: string; level?: string; statusLabel?: string; phase?: string };
};

const byPath = new Map(pages.map((p) => [p.path, p]));
export const pageByPath = (p: string) => byPath.get(p.replace(/^\/|\/$/g, ''));
/** A page that renders: every page in review mode, finished pages only once published. */
export const isLive = (p?: Page) => !!p && (REVIEW || p.status === 'full');
export const livePages = () => pages.filter((p) => isLive(p));
/** Pages search engines may index (never outlines). */
export const indexable = () => pages.filter((p) => p.status === 'full');

const bodies = import.meta.glob('../content/pages/**/*.html', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const mds = import.meta.glob('../content/md/**/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
export const rawBody = (p: string) => bodies[`../content/pages/${p || 'index'}.html`] ?? '';
export const markdownOf = (p: string) => mds[`../content/md/${p || 'index'}.md`];

/** Ready-to-serve HTML: links under this base; once published, links to
 *  pages that don't render (outlines) become plain text and their cards go. */
export function render(html: string) {
  let out = html;
  if (!REVIEW) {
    out = out.replace(/<li><a class="related-card"[^>]*data-page="([^"]*)"[^>]*>[\s\S]*?<\/a><\/li>/g, (m, p) => (p === '' || isLive(pageByPath(p)) ? m : ''));
    out = out.replace(/<a ([^>]*?)data-page="([^"]*)"([^>]*)>([\s\S]*?)<\/a>/g, (m, _a, p, _b, inner) => (p === '' || isLive(pageByPath(p)) ? m : `<span class="link-planned">${inner}</span>`));
  }
  return out.replaceAll('%BASE%', BASE);
}

/** The guide section a page belongs to (for the hero tabs). */
export const sectionOf = (p: Page) => (SECTIONS.some((s) => s.key === p.section) ? p.section : '');

/** Breadcrumb labels: "Part 3" reads "Part 3: Annual health check-ups". */
export function crumbLabel(c: Crumb) {
  const m = c.label.match(/^Part (\d+)$/);
  if (!m) return c.label;
  const t = home.toc.find((x) => x.part === Number(m[1]));
  return t ? `Part ${m[1]}: ${t.name.split(':')[0]}` : c.label;
}

/** Short labels for the section strip. */
export const stripLabel = (label: string) => label.replace(/^Part \d+:\s*/, '').split(':')[0];
