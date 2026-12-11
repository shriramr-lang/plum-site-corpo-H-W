#!/usr/bin/env node
/**
 * check-build: audit dist/ before pushing to the Webflow Cloud branch.
 *
 *   npm run build && npm run check
 *
 * Fails (exit 1) on what would break a page on plumhq.com or cost it in
 * search: missing or duplicate SEO tags, a wrong canonical, invalid JSON-LD,
 * an FAQPage that doesn't match the visible questions, more than one <h1>,
 * links or assets that don't resolve under the mount, artifact links left
 * unconverted, stale ?v= hashes, analytics loaded twice, files over Webflow
 * Cloud's limits. Once REVIEW is off (src/lib/site.ts) it also fails while a
 * finished page still carries a "todo" or "verify" marker. Warns on lengths
 * a person should look at.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashes } from './version-assets.mjs';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(APP, 'dist');
const MOUNT = '/corporate-health-and-wellness';
const ORIGIN = 'https://www.plumhq.com';
const errors = [], warns = [], ok = [];
const need = (cond, msg) => (cond ? ok.push(msg) : errors.push(msg));
if (!fs.existsSync(DIST)) { console.error('✗ no dist/ — run `npm run build` first'); process.exit(1); }

const REVIEW = /export const REVIEW = true/.test(fs.readFileSync(path.join(APP, 'src/lib/site.ts'), 'utf8'));
const decode = (s = '') => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
const pagesData = JSON.parse(fs.readFileSync(path.join(APP, 'src/data/pages.json'), 'utf8'));
const live = pagesData.filter((p) => REVIEW || p.status === 'full');
const PAGES = [
  { file: 'index.html', url: `${ORIGIN}${MOUNT}`, md: 'index.md', status: 'full' },
  ...live.map((p) => ({ file: `${p.path}.html`, url: `${ORIGIN}${MOUNT}/${p.path}`, md: `md/${p.path}.md`, status: p.status })),
];
const titlesSeen = new Map(), descSeen = new Map();
const builtFiles = new Set();
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) walk(p); else builtFiles.add(path.relative(DIST, p));
});
walk(DIST);
const resolvesTo = (u) => {
  // A link under the mount: a page (<path>.html), a Markdown or text file, an asset.
  const rel = decodeURIComponent(u.replace(MOUNT, '').replace(/^\//, '').replace(/[?#].*$/, ''));
  return rel === '' || builtFiles.has(rel) || builtFiles.has(`${rel}.html`);
};
let todoTotal = 0;
const brokenLinks = new Map();

for (const p of PAGES) {
  const file = path.join(DIST, p.file);
  const tag = p.file;
  if (!fs.existsSync(file)) { errors.push(`${tag}: missing`); continue; }
  const html = fs.readFileSync(file, 'utf8');
  const head = html.slice(0, html.indexOf('</head>'));
  const body = html.slice(html.indexOf('<body'));
  const meta = (attr, name) => {
    const all = [...head.matchAll(new RegExp(`<meta[^>]*${attr}="${name}"[^>]*>`, 'g'))];
    return { n: all.length, content: all[0] ? decode((all[0][0].match(/content="([^"]*)"/) || [])[1]) : undefined };
  };
  const outline = p.status === 'outline';
  const titles = [...head.matchAll(/<title>([^<]*)<\/title>/g)];
  need(titles.length === 1, `${tag}: one <title>`);
  const title = decode(titles[0]?.[1]);
  if (!outline) {
    if (title.length > 65) warns.push(`${tag}: <title> is ${title.length} chars (aim for ~60): ${title}`);
    if (titlesSeen.has(title)) errors.push(`${tag}: same <title> as ${titlesSeen.get(title)}`); else titlesSeen.set(title, tag);
  }
  const desc = meta('name', 'description');
  need(desc.n === 1, `${tag}: one meta description`);
  if (!outline && desc.content && (desc.content.length < 70 || desc.content.length > 160)) warns.push(`${tag}: description is ${desc.content.length} chars (70–160)`);
  if (!outline && desc.content && descSeen.has(desc.content)) errors.push(`${tag}: same description as ${descSeen.get(desc.content)}`); else if (desc.content) descSeen.set(desc.content, tag);

  const canon = [...head.matchAll(/<link rel="canonical" href="([^"]+)"/g)];
  need(canon.length === 1 && canon[0][1] === p.url, `${tag}: canonical = ${p.url}`);
  need(/<html lang="en-IN"/.test(html), `${tag}: lang="en-IN"`);
  const robots = meta('name', 'robots').content || '';
  if (REVIEW || outline) need(robots.startsWith('noindex'), `${tag}: robots noindex (${REVIEW ? 'review mode' : 'outline'})`);
  else need(robots.startsWith('index, follow'), `${tag}: robots index, follow`);
  for (const m of ['og:title', 'og:description', 'og:url', 'og:image', 'og:type', 'og:site_name']) need(meta('property', m).n === 1, `${tag}: one ${m}`);
  for (const m of ['twitter:card', 'twitter:title', 'twitter:image']) need(meta('name', m).n === 1, `${tag}: one ${m}`);
  const og = meta('property', 'og:image').content || '';
  need(og.startsWith(`${ORIGIN}${MOUNT}/og/`) && fs.existsSync(path.join(APP, 'public', og.replace(`${ORIGIN}${MOUNT}/`, ''))), `${tag}: og:image exists (${og.split('/').pop()})`);
  need((html.match(/<h1[\s>]/g) || []).length === 1, `${tag}: exactly one <h1>`);
  need(![...html.matchAll(/<summary[\s>][\s\S]*?<\/summary>/g)].some((m) => /<a[\s>]/.test(m[0])), `${tag}: no links inside accordion <summary>`);
  need(/rel="alternate" type="text\/markdown"/.test(head) && /rel="describedby"[^>]*llms\.txt/.test(head), `${tag}: Markdown and llms.txt linked from the head`);

  // The artifact's links all converted; no template tokens left.
  need(!html.includes('%BASE%'), `${tag}: no %BASE% left`);
  need(!/href="(?:\.\.\/)*[\w-]+(?:\/[\w-]+)*\/index\.html/.test(body) && !/href="\.\.\//.test(body), `${tag}: no relative artifact links (../x/index.html) left`);

  // Conversion: dock, call to action, every quote link tagged.
  need(/data-dock/.test(html) && (html.match(/data-ai="/g) || []).length === 4, `${tag}: dock with Summarise with AI (4 assistants)`);
  need(/id="talk"/.test(html) && /data-cta="cta_band"/.test(html) && /data-cta="dock"/.test(html), `${tag}: call to action band and dock "Get a quote"`);
  const quotes = [...body.matchAll(/<a [^>]*href="https:\/\/www\.plumhq\.com\/get-quote"[^>]*>\s*Get a quote\s*<\/a>/g)].map((m) => m[0]);
  need(quotes.every((a) => /data-cta="/.test(a)), `${tag}: every "Get a quote" button carries data-cta`);
  need(/class="footer-section"/.test(html) && /IRDAI Registration No: 897/.test(html) && /class="navbar w-nav"|class="navbar /.test(html), `${tag}: plumhq.com navbar and footer (with the IRDAI line)`);
  need(/class="ai-version"/.test(html), `${tag}: "For AI assistants" line`);

  // Analytics: GTM host-gated, Ahrefs direct, nothing doubled.
  need(/googletagmanager\.com\/gtm\.js\?id=/.test(head) && /'dataLayer','GTM-NRWNV4G'/.test(head), `${tag}: GTM-NRWNV4G`);
  need(/plumhq\\\.com\$\/\.test\(location\.hostname\)/.test(head), `${tag}: GTM only on plumhq.com hosts`);
  need(!/gtag\/js\?id=G-/.test(html) && !html.includes('api.factors.ai'), `${tag}: GA4 and Factors not loaded directly`);
  need(/analytics\.ahrefs\.com\/analytics\.js" data-key="ItUz8HwzBdaLPj8QnqrHAg"/.test(head), `${tag}: Ahrefs Web Analytics`);

  // JSON-LD: finished pages only.
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  if (outline) need(blocks.length === 0, `${tag}: no JSON-LD on an outline`);
  else {
    need(blocks.length === 1, `${tag}: one JSON-LD block`);
    let graph = [];
    try { graph = JSON.parse(blocks[0][1])['@graph'] || []; ok.push(`${tag}: JSON-LD parses`); } catch (e) { errors.push(`${tag}: JSON-LD does not parse: ${e.message}`); }
    const types = graph.map((n) => n['@type']);
    for (const t of ['Organization', 'WebSite', 'WebPage', 'Article', 'BreadcrumbList']) need(types.includes(t), `${tag}: @graph has ${t}`);
    need(graph.find((n) => n['@type'] === 'Organization')?.['@id'] === `${ORIGIN}/#organization`, `${tag}: Organization reuses the homepage @id`);
    need(graph.find((n) => n['@type'] === 'WebPage')?.url === p.url, `${tag}: WebPage url = canonical`);
    const faq = graph.find((n) => n['@type'] === 'FAQPage');
    if (faq) {
      const text = decode(html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<span class="(?:todo|verify)">[\s\S]*?<\/span>/g, '').replace(/<\/?(?:a|strong|em|b|i|span|small|abbr|code)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').replace(/\s+([.,;:])/g, '$1');
      const missing = faq.mainEntity.filter((q) => !text.includes(q.name) || !text.includes(q.acceptedAnswer.text));
      need(missing.length === 0, `${tag}: all ${faq.mainEntity.length} FAQPage questions and answers are on the page word for word${missing.length ? ` (missing: ${missing.map((m) => m.name).join(' | ')})` : ''}`);
    }
  }

  // Review markers.
  const todos = (body.match(/class="(?:todo|verify)"/g) || []).length;
  todoTotal += todos;
  if (!REVIEW && !outline) need(todos === 0, `${tag}: no todo or verify markers on a published page${todos ? ` (${todos} left)` : ''}`);

  // Every link and asset under the mount resolves.
  const refs = [...body.matchAll(/(?:href|src)="(\/corporate-health-and-wellness(?:\/[^"]*)?)"/g)].map((m) => m[1]).concat(
    [...head.matchAll(/(?:href|src)="(\/corporate-health-and-wellness\/[^"#?]+\.(?:css|js|svg|png|jpg|avif|webp|woff2?|ico|xml|txt|md|json))(?:\?[^"]*)?"/g)].map((m) => m[1]));
  for (const r of new Set(refs)) if (!resolvesTo(r)) { if (!brokenLinks.has(r)) brokenLinks.set(r, []); brokenLinks.get(r).push(tag); }
}
need(brokenLinks.size === 0, `every link and asset under the mount resolves${brokenLinks.size ? ` (broken: ${[...brokenLinks].slice(0, 12).map(([u, f]) => `${u} ← ${f[0]}${f.length > 1 ? ` +${f.length - 1}` : ''}`).join(', ')})` : ''}`);
ok.push(`${PAGES.length} pages checked (${REVIEW ? 'review mode: every page, all noindex' : 'published: finished pages only'}); ${todoTotal} todo/verify markers in the copy`);

// ?v= hashes are current.
const committed = JSON.parse(fs.readFileSync(path.join(APP, 'src/lib/asset-versions.json'), 'utf8'));
const current = hashes();
const stale = Object.keys(current).filter((k) => committed[k] !== current[k]);
need(stale.length === 0, `asset ?v= hashes current${stale.length ? ` (stale: ${stale.join(', ')}; run npm run assets)` : ''}`);

// Agent files.
for (const f of [...PAGES.map((p) => p.md), 'llms.txt', 'sitemap.xml', 'search.json']) {
  const p = path.join(DIST, f);
  if (!fs.existsSync(p)) { errors.push(`${f} not built`); continue; }
  if (f.endsWith('.md')) {
    const n = fs.readFileSync(p, 'utf8').length;
    if (n > 100000) errors.push(`${f} is ${Math.round(n / 1000)}k characters (AI fetchers stop around 100–120k)`);
    else if (n > 60000) warns.push(`${f} is ${Math.round(n / 1000)}k characters`);
  }
}
ok.push(`${PAGES.length} Markdown editions built`);
const indexable = [{ url: `${ORIGIN}${MOUNT}` }, ...pagesData.filter((p) => p.status === 'full').map((p) => ({ url: `${ORIGIN}${MOUNT}/${p.path}` }))];
const sitemap = fs.existsSync(path.join(DIST, 'sitemap.xml')) ? fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8') : '';
const outlineUrls = pagesData.filter((p) => p.status === 'outline').map((p) => `${ORIGIN}${MOUNT}/${p.path}<`);
need(indexable.every((p) => sitemap.includes(`<loc>${p.url}</loc>`)) && !outlineUrls.some((u) => sitemap.includes(u)) && !sitemap.includes('.md<'), `sitemap lists all ${indexable.length} finished pages, no outlines, no Markdown`);
const llms = fs.existsSync(path.join(DIST, 'llms.txt')) ? fs.readFileSync(path.join(DIST, 'llms.txt'), 'utf8') : '';
need(indexable.every((p) => llms.includes(`(${p.url})`) || llms.includes(`${p.url} `)), `llms.txt links all ${indexable.length} finished pages`);
need(/noindex/.test(fs.readFileSync(path.join(DIST, '404.html'), 'utf8')), '404 page is noindex');
if (REVIEW) need(fs.existsSync(path.join(DIST, 'staging.html')) && /noindex/.test(fs.readFileSync(path.join(DIST, 'staging.html'), 'utf8')), 'status page built, noindex');
else need((!fs.existsSync(path.join(DIST, 'staging.html')) || !fs.readFileSync(path.join(DIST, 'staging.html'), 'utf8').includes('staging-table')) && pagesData.filter((p) => p.status === 'outline').every((p) => !fs.existsSync(path.join(DIST, `${p.path}.html`))), 'published: no status page, no outline pages');
if (REVIEW) warns.push('REVIEW is on (src/lib/site.ts): every page is noindex. Turn it off to publish.');

// Webflow Cloud limits.
let total = 0; const big = [];
for (const f of builtFiles) { const s = fs.statSync(path.join(DIST, f)).size; total += s; if (s > 20 * 1024 * 1024) big.push(f); }
need(big.length === 0, 'no file over 20 MB');
need(total < 100 * 1024 * 1024, `build is ${(total / 1024 / 1024).toFixed(1)} MB (limit 100 MB)`);

const verbose = process.argv.includes('--verbose');
if (verbose) for (const m of ok) console.log(`  ✓ ${m}`);
else console.log(`  ✓ ${ok.length} checks passed (--verbose lists them)`);
for (const m of warns) console.log(`  ! ${m}`);
for (const m of errors) console.log(`  ✗ ${m}`);
console.log(`\n${errors.length ? '✗' : '✓'} ${ok.length} passed, ${warns.length} warnings, ${errors.length} errors`);
process.exit(errors.length ? 1 : 0);
