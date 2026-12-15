#!/usr/bin/env node
/**
 * import-artifact: turn the exported staging artifact ("Corporate Health and
 * Wellness in India (staging)") into this app's content.
 *
 *   npm run import -- <export-dir>
 *
 * <export-dir> holds the artifact's files as published: index.html, one
 * <path>/index.html per page, staging/index.html and assets/. Re-runnable: it
 * rewrites everything below and nothing else, so run it again whenever the
 * artifact changes, then `npm run build && npm run check`. Webflow Cloud runs
 * only `astro build`, so commit what this writes:
 *
 *   src/content/pages/<path>.html   each page's body (index.html is the hub)
 *   src/content/md/<path>.md        the same page in Markdown, for AI assistants
 *   src/data/pages.json             every page: title, description, crumbs, status…
 *   src/data/home.json              the main guide's hero, stats, cards, contents
 *   src/data/search.json            the search index
 *
 * What changes on the way in:
 *  - the artifact's own header, footer, search box and staging banner go (the
 *    plumhq.com navbar and footer and the app's layout replace them);
 *  - relative links (../x/index.html#a) become %BASE%/x#a with data-page="x",
 *    so they work under any mount and the layout can tell an outline page from
 *    a finished one;
 *  - "Part N: Title" headings get the guide's section label, runs of
 *    <details> become the accordion, Related lists become cards, table cells
 *    get data-l labels for the stacked phone layout;
 *  - nothing is rewritten in the copy itself. Every "todo" and "verify" marker
 *    stays, so review notes keep showing until someone resolves them.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.argv[2];
if (!SRC || !fs.existsSync(path.join(SRC, 'index.html'))) {
  console.error('usage: npm run import -- <export-dir>   (the folder with the artifact\'s index.html)');
  process.exit(1);
}
const ROOT = 'https://www.plumhq.com/corporate-wellness';
// Pages rewritten in this repo, in the export's own format. A file here wins over the
// export's copy, so re-importing a newer artifact never loses these edits.
const OVERRIDES = path.join(APP, 'content-src/overrides');
const readSrc = (rel) => fs.readFileSync(fs.existsSync(path.join(OVERRIDES, rel)) ? path.join(OVERRIDES, rel) : path.join(SRC, rel), 'utf8');
const OUT_PAGES = path.join(APP, 'src/content/pages');
const OUT_MD = path.join(APP, 'src/content/md');
const OUT_DATA = path.join(APP, 'src/data');

// ── Helpers ──────────────────────────────────────────────────────────────
const walk = (dir, rel = '') => fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap((e) => {
  const r = rel ? `${rel}/${e.name}` : e.name;
  return e.isDirectory() ? walk(dir, r) : [r];
});
const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (s) => s.toLowerCase().replace(/&[a-z]+;/g, '').replace(/[’'"]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
/** Text of an element without the review markers (todo / verify). */
const cleanText = (el) => {
  if (!el) return '';
  const c = el.cloneNode(true);
  c.querySelectorAll('.todo, .verify').forEach((n) => n.remove());
  return text(c).replace(/\s+([.,;:])/g, '$1');
};

/** A link in the export, resolved against the page it sits on, as a path under the mount. */
function resolve(href, fileRel) {
  if (!href || /^(https?:|mailto:|tel:|#|javascript:)/i.test(href)) return null;
  const u = new URL(href, `https://x/${fileRel}`);
  let p = decodeURIComponent(u.pathname).replace(/^\//, '');
  if (p.startsWith('assets/')) return null;
  p = p.replace(/(^|\/)index\.html$/, '').replace(/\/$/, '');
  return { path: p, hash: u.hash || '' };
}
const hrefFor = (r) => `%BASE%${r.path ? `/${r.path}` : ''}${r.hash}`;

// ── The staging table: part, ID, level, status and phase of every page ──
const staging = new Map();
const parts = [];          // Parts that live inside the main guide (no page of their own)
{
  const { document } = parseHTML(readSrc('staging/index.html'));
  for (const tr of document.querySelectorAll('table tbody tr')) {
    const td = [...tr.querySelectorAll('td')];
    const a = td[2]?.querySelector('a');
    if (!a) continue;
    const r = resolve(a.getAttribute('href'), 'staging/index.html');
    const row = { part: text(td[0]), id: text(td[1]), title: text(a), level: text(td[3]), statusLabel: text(td[4]), phase: text(td[5]) };
    if (r.hash && !r.path) parts.push({ ...row, hash: r.hash });
    else staging.set(r.path, row);
  }
}

// ── Transforms shared by every page ─────────────────────────────────────
function transformLinks(root, fileRel) {
  for (const a of root.querySelectorAll('a[href]')) {
    const r = resolve(a.getAttribute('href'), fileRel);
    if (!r) continue;
    a.setAttribute('href', hrefFor(r));
    a.setAttribute('data-page', r.path);
  }
  // The one inline script (the 40+ rule checker) builds links in a template string.
  for (const s of root.querySelectorAll('script')) {
    s.textContent = s.textContent.replace(/(?:\.\.\/)+([\w./-]*?)\/?index\.html(#[\w-]+)?/g, (m) => {
      const r = resolve(m, fileRel);
      return r ? `${hrefFor(r)}" data-page="${r.path}` : m;
    });
  }
}

function transformTables(root) {
  for (const t of root.querySelectorAll('table.stack')) {
    const heads = [...t.querySelectorAll('thead th')].map(text);
    if (!heads.length) { t.classList.add('stack--rows'); continue; }
    for (const tr of t.querySelectorAll('tbody tr')) {
      [...tr.children].forEach((cell, i) => { if (heads[i]) cell.setAttribute('data-l', heads[i]); });
    }
  }
  for (const w of root.querySelectorAll('.tablewrap')) w.setAttribute('tabindex', '0');
}

/** Runs of <details> become one accordion; returns the questions for FAQPage. */
function transformDetails(document, root) {
  const faq = [];
  const all = [...root.querySelectorAll('details')].filter((d) => !d.parentElement.closest('details'));
  const done = new Set();
  for (const d of all) {
    if (done.has(d)) continue;
    const run = [d];
    let n = d.nextElementSibling;
    while (n && n.tagName === 'DETAILS') { run.push(n); n = n.nextElementSibling; }
    const wrap = document.createElement('div');
    wrap.setAttribute('class', 'deep-accordion faq-list');
    d.parentNode.insertBefore(wrap, d);
    for (const item of run) {
      done.add(item);
      const summary = item.querySelector('summary');
      const qHtml = summary ? summary.innerHTML : '';
      const q = cleanText(summary);
      summary?.remove();
      const body = item.innerHTML;
      const tmp = document.createElement('div');
      tmp.innerHTML = body;
      faq.push({ q, a: cleanText(tmp) });
      item.innerHTML = `<summary><div class="acc-summary-inner"><div class="acc-summary-label">Question</div><h3 class="acc-summary-title">${qHtml}</h3></div><span class="deep-acc-indicator" aria-hidden="true">+</span></summary><div class="deep-acc-body">${body}</div>`;
      wrap.appendChild(item);
    }
  }
  return faq;
}

function transformRelated(root) {
  for (const ul of root.querySelectorAll('ul.related')) {
    ul.setAttribute('class', 'related-grid');
    for (const a of ul.querySelectorAll('a')) {
      const small = a.querySelector('small');
      const note = small ? small.innerHTML : '';
      small?.remove();
      a.setAttribute('class', 'related-card');
      a.innerHTML = `<span class="related-title">${a.innerHTML.trim()}</span>${note ? `<span class="related-note">${note}</span>` : ''}`;
    }
  }
}

function transformPlumBlock(root) {
  for (const b of root.querySelectorAll('.plum-block')) {
    const h = b.querySelector('h3');
    if (h) h.insertAdjacentHTML('beforebegin', '<p class="plum-block-k">Plum</p>');
    for (const p of b.querySelectorAll('p')) {
      const a = p.querySelector('a[href^="https://www.plumhq.com/get-quote"]');
      if (a && /^get a quote$/i.test(text(a)) && p.firstElementChild === a) {
        const note = text(p).replace(/^get a quote\s*/i, '').replace(/^\(|\)$/g, '');
        p.setAttribute('class', 'plum-block-cta');
        p.innerHTML = `<a class="cta-btn" href="https://www.plumhq.com/get-quote" data-cta="plum_block">Get a quote</a>${note ? `<span class="plum-block-note">${esc(note.charAt(0).toUpperCase() + note.slice(1))}</span>` : ''}`;
      }
    }
    b.querySelectorAll('a[href^="https://www.plumhq.com/"]').forEach((a) => a.classList.add('prod-link'));
  }
}

/** "Part N: Title" headings carry the guide's section label and arrow rule. */
function transformParts(root, withRules) {
  for (const h of root.querySelectorAll('h2')) {
    h.removeAttribute('style');
    if (!h.id) h.id = slugify(text(h));
    const m = text(h).match(/^Part (\d+):\s*(.+)$/);
    if (m) {
      h.innerHTML = h.innerHTML.replace(/^\s*Part \d+:\s*/, '');
      h.insertAdjacentHTML('beforebegin', `${withRules ? '<div class="rule-section" aria-hidden="true"><div class="rule-arr-l"></div><div class="rule-line"></div><div class="rule-arr-r"></div></div>' : ''}<div class="section-label">Part ${m[1]}</div>`);
      h.setAttribute('data-part', m[1]);
    } else if (withRules) {
      h.insertAdjacentHTML('beforebegin', '<div class="rule-section" aria-hidden="true"><div class="rule-arr-l"></div><div class="rule-line"></div><div class="rule-arr-r"></div></div>');
    }
  }
}

function tidy(root) {
  root.querySelectorAll('[markdown]').forEach((el) => el.removeAttribute('markdown'));
  root.querySelectorAll('h2[style], article[style]').forEach((el) => el.removeAttribute('style'));
  root.querySelectorAll('.chk').forEach((li) => li.parentElement && li.parentElement.classList.add('chk-list'));
  root.querySelectorAll('a[href^="http"]').forEach((a) => {
    if (!a.getAttribute('href').startsWith('https://www.plumhq.com')) a.setAttribute('rel', 'noopener');
  });
}

/** A meta description: the artifact's own when it says something, else the page's answer. */
function describe(own, h1Text, article, status) {
  const ok = (s) => s && s.length >= 70 && s.toLowerCase() !== h1Text.toLowerCase();
  if (ok(own)) return clip(own);
  if (status === 'outline') return clip(`${h1Text}: a planned page in Plum's guide to corporate health and wellness in India.`);
  const first = article.querySelector('.answer') || article.querySelector('ul.inshort') || [...article.querySelectorAll(':scope > p')].find((p) => !p.classList.contains('meta') && cleanText(p).length > 60);
  const t = cleanText(first);
  return t ? clip(t) : clip(`${h1Text}. A Plum guide for HR teams in India.`);
}
function clip(s) {
  s = s.replace(/\s+/g, ' ').trim();
  if (s.length <= 160) return s;
  const sentences = s.match(/[^.!?]+[.!?]+(\s|$)/g) || [];
  let out = '';
  for (const x of sentences) { if ((out + x).trim().length > 160) break; out += x; }
  out = out.trim();
  if (out.length >= 70) return out;
  const cut = s.slice(0, 157);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

// ── Markdown ─────────────────────────────────────────────────────────────
const td = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', codeBlockStyle: 'fenced' });
td.use(gfm);
td.remove(['script', 'form', 'style']);
td.addRule('todo', { filter: (n) => n.nodeName === 'SPAN' && /\b(todo|verify)\b/.test(n.getAttribute('class') || ''), replacement: (c, n) => (/\bverify\b/.test(n.getAttribute('class')) ? '[Verify]' : `[To do: ${c}]`) });
td.addRule('rule', { filter: (n) => /\brule-section\b/.test(n.getAttribute?.('class') || ''), replacement: () => '' });
td.addRule('label', { filter: (n) => /\b(section-label|plum-block-k|acc-summary-label)\b/.test(n.getAttribute?.('class') || ''), replacement: (c) => (c.startsWith('Part ') ? `\n\n**${c}**\n\n` : '') });
td.addRule('summary', { filter: 'summary', replacement: (c) => `\n\n### ${c.replace(/^\s*Question\s*/, '').replace(/^#+\s*/, '').replace(/\s*\+\s*$/, '').trim()}\n\n` });
td.addRule('indicator', { filter: (n) => /\bdeep-acc-indicator\b/.test(n.getAttribute?.('class') || ''), replacement: () => '' });
td.addRule('related', { filter: (n) => /\brelated-note\b/.test(n.getAttribute?.('class') || ''), replacement: (c) => ` (${c})` });
const toMd = (html) => td.turndown(html.replaceAll('%BASE%', ROOT).replace(/ data-page="[^"]*"/g, '')).replace(/\n{3,}/g, '\n\n').trim();

// ── Pages ────────────────────────────────────────────────────────────────
fs.rmSync(OUT_PAGES, { recursive: true, force: true });
fs.rmSync(OUT_MD, { recursive: true, force: true });
const files = walk(SRC).filter((f) => f.endsWith('index.html') && f !== 'index.html' && !f.startsWith('staging/'));
const pages = [];
const write = (dir, rel, body) => { const p = path.join(dir, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, body); };

for (const file of files.sort()) {
  const pagePath = file.replace(/\/index\.html$/, '');
  const { document } = parseHTML(readSrc(file));
  const article = document.querySelector('article.article');
  const h1 = article.querySelector('h1');
  const metaEl = [...article.children].find((c) => c.tagName === 'P' && c.classList.contains('meta'));
  const ledeEl = [...article.children].find((c) => c.classList.contains('lede'));
  const ledeHtml = ledeEl ? (ledeEl.tagName === 'DIV' ? (ledeEl.querySelector('p')?.innerHTML ?? ledeEl.innerHTML) : ledeEl.innerHTML).trim() : '';
  const ledeText = cleanText(ledeEl);
  const status = article.querySelector('.outline-note') ? 'outline' : 'full';
  const row = staging.get(pagePath) || {};
  const toc = [...document.querySelectorAll('aside.toc a')].map((a) => ({ id: a.getAttribute('href').replace(/^#/, ''), label: text(a) }));
  const crumbs = [...document.querySelectorAll('nav.crumbs a')].map((a) => {
    const r = resolve(a.getAttribute('href'), file);
    return { label: text(a), path: r ? r.path : '', hash: r ? r.hash : '' };
  });
  const sw = article.querySelector('nav.switch');
  const title = text(document.querySelector('title')).replace(/\s*\|\s*Plum$/, '');
  const ownDesc = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
  const h1Text = text(h1);

  // Out of the body: the title, meta line, lede and guide switcher go to the hero.
  h1.remove(); metaEl?.remove(); ledeEl?.remove(); sw?.remove();
  article.querySelectorAll('h2#related, h2#further-reading').forEach((h) => h.setAttribute('class', 'related-h'));
  transformLinks(article, file);
  transformTables(article);
  const faq = transformDetails(document, article);
  transformRelated(article);
  transformPlumBlock(article);
  transformParts(article, false);
  tidy(article);
  const description = describe(ledeText.length >= 70 ? ledeText : ownDesc, h1Text, article, status);

  const words = cleanText(article).split(/\s+/).filter(Boolean).length + h1Text.split(/\s+/).length;
  const metaHtml = metaEl ? metaEl.innerHTML : '';
  const minutes = Number((metaHtml.match(/(\d+)-minute read/) || [])[1]) || Math.max(1, Math.round(words / 220));
  const sections = toc.length ? toc : [...article.querySelectorAll('h2[id]')].map((h) => ({ id: h.id, label: text(h) }));
  const body = article.innerHTML.trim();
  write(OUT_PAGES, `${pagePath}.html`, body + '\n');

  pages.push({
    path: pagePath,
    id: document.body.getAttribute('data-id') || row.id || '',
    title,
    h1: h1.innerHTML.trim(),
    h1Text,
    description,
    meta: metaHtml,
    lede: ledeHtml,
    crumbs,
    sections,
    status,
    statusLabel: row.statusLabel || (status === 'outline' ? 'Outline' : 'Full draft'),
    level: row.level || '',
    part: row.part || '',
    phase: row.phase || '',
    section: pagePath.split('/')[0],
    minutes,
    words,
    faq: status === 'full' ? faq.filter((f) => f.q && f.a) : [],
  });
}

// ── The main guide ───────────────────────────────────────────────────────
const home = {};
{
  const file = 'index.html';
  const { document } = parseHTML(readSrc(file));
  const hero = document.querySelector('section.hero');
  transformLinks(hero, file);
  home.title = text(document.querySelector('title')).replace(/\s*\|\s*Plum$/, '');
  home.ownDescription = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
  home.h1 = hero.querySelector('h1').innerHTML.trim();
  home.h1Text = text(hero.querySelector('h1'));
  home.lede = hero.querySelector('.lede').innerHTML.trim();
  home.meta = hero.querySelector('p.meta')?.innerHTML.trim() || '';
  home.stats = [...hero.querySelectorAll('.num')].map((n) => {
    const b = n.querySelector('b'), s = n.querySelector('span:not(.verify)');
    const value = text(b), label = text(s);
    b.remove(); s.remove(); n.querySelector('br')?.remove();
    return { value, label, source: n.innerHTML.trim() };
  });
  home.figcaption = text(hero.querySelector('figcaption'));
  home.cards = [...document.querySelectorAll('.cards a.card')].map((a) => ({
    color: (a.getAttribute('style') || '').replace(/^--c:\s*/, ''),
    path: resolve(a.getAttribute('href'), file).path,
    title: text(a.querySelector('b')),
    text: text(a.querySelector('span')),
    small: text(a.querySelector('small')),
  }));
  home.toc = [...document.querySelectorAll('aside.toc a')].map((a) => {
    const label = text(a), m = label.match(/^Part (\d+):\s*(.+)$/);
    return { id: a.getAttribute('href').replace(/^#/, ''), label, part: m ? Number(m[1]) : null, name: m ? m[2] : label };
  });
  const article = document.querySelector('article.article');
  transformLinks(article, file);
  transformTables(article);
  home.faq = transformDetails(document, article).filter((f) => f.q && f.a);
  transformParts(article, true);
  tidy(article);
  article.querySelectorAll('.facts > div').forEach((d) => {
    const b = d.querySelector('b');
    if (b) b.outerHTML = `<span class="fact-k">${b.innerHTML}</span>`;
  });
  home.words = cleanText(article).split(/\s+/).filter(Boolean).length;
  home.minutes = Number((home.meta.match(/(\d+)-minute read/) || [])[1]) || Math.max(1, Math.round(home.words / 220));
  home.description = clip(home.ownDescription.length >= 70 ? home.ownDescription : `${cleanText(hero.querySelector('.lede'))}`);
  home.parts = parts.map((p) => ({ ...p, hash: p.hash.replace(/^#/, '') }));
  write(OUT_PAGES, 'index.html', article.innerHTML.trim() + '\n');
  home.staging = staging.get('') || {};
}

// Titles and descriptions must be unique: make any repeat specific.
{
  const seen = new Map();
  for (const p of pages) {
    if (seen.has(p.description) || p.description === home.description) p.description = clip(`${p.h1Text}: ${p.description}`);
    seen.set(p.description, p.path);
  }
}

// ── Markdown editions and the search index ───────────────────────────────
const byPath = new Map(pages.map((p) => [p.path, p]));
for (const p of pages) {
  const html = fs.readFileSync(path.join(OUT_PAGES, `${p.path}.html`), 'utf8');
  const head = [
    `# ${p.h1Text}`,
    '',
    `> ${p.description}`,
    '',
    `- Page: ${ROOT}/${p.path}`,
    `- Part of: Corporate Health and Wellness in India, a Plum guide for HR teams (${ROOT})`,
    p.status === 'outline' ? '- Status: outline (a planned page; the brief below is for the writer)' : `- Reading time: ${p.minutes} minutes`,
    '- General information, not legal, tax or medical advice.',
    '',
  ].join('\n');
  write(OUT_MD, `${p.path}.md`, `${head}\n${toMd(html)}\n`);
}
{
  const html = fs.readFileSync(path.join(OUT_PAGES, 'index.html'), 'utf8');
  const head = [
    `# ${home.h1Text}`,
    '',
    `> ${home.description}`,
    '',
    `- Page: ${ROOT}`,
    `- Reading time: ${home.minutes} minutes`,
    '- Built on Plum data from 15,312 health plans and 5.2 lakh claims (The Standard of Employee Benefits 2026–27: https://www.plumhq.com/standard-of-employee-benefits)',
    '- General information, not legal, tax or medical advice.',
    '',
    '## Key numbers',
    '',
    ...home.stats.map((s) => `- **${s.value}** ${s.label}`),
    '',
    '## The guides',
    '',
    ...home.cards.map((c) => `- [${c.title}](${ROOT}/${c.path}): ${c.text}`),
    '',
  ].join('\n');
  write(OUT_MD, 'index.md', `${head}\n${toMd(html)}\n`);
}

const LABEL = { '': 'The guide', 'health-check-ups': 'Check-ups', telehealth: 'TeleHealth', 'mental-health': 'Mental health', 'preventive-care': 'Preventive care', research: 'Research', tools: 'Tools', glossary: 'Glossary' };
const search = [
  ...home.toc.filter((t) => t.part).map((t) => ({ t: t.label, u: `#${t.id}`, p: 'The main guide', s: 'full' })),
  ...pages.map((p) => ({ t: p.h1Text, u: p.path, p: LABEL[p.section] || p.part || 'The guide', s: p.status })),
];

fs.mkdirSync(OUT_DATA, { recursive: true });
fs.writeFileSync(path.join(OUT_DATA, 'pages.json'), JSON.stringify(pages, null, 1) + '\n');
fs.writeFileSync(path.join(OUT_DATA, 'home.json'), JSON.stringify(home, null, 1) + '\n');
fs.writeFileSync(path.join(OUT_DATA, 'search.json'), JSON.stringify(search) + '\n');

// ── Report ───────────────────────────────────────────────────────────────
const full = pages.filter((p) => p.status === 'full').length;
const missing = [...staging.keys()].filter((k) => k && !byPath.has(k));
const marks = (h) => (h.match(/class="(?:todo|verify)"/g) || []).length;
const marksOf = (p) => marks(fs.readFileSync(path.join(OUT_PAGES, `${p.path}.html`), 'utf8')) + marks(p.meta) + marks(p.lede);
const homeMarks = marks(fs.readFileSync(path.join(OUT_PAGES, 'index.html'), 'utf8')) + marks(home.meta) + home.stats.reduce((a, s) => a + marks(s.source), 0);
const fullMarked = pages.filter((p) => p.status === 'full' && marksOf(p) > 0);
const todo = homeMarks + fullMarked.reduce((a, p) => a + marksOf(p), 0);
console.log(`✓ ${pages.length + 1} pages (main guide + ${full} full drafts and hubs + ${pages.length - full} outlines)`);
console.log(`✓ ${home.toc.length} main-guide sections, ${home.faq.length} quick answers, ${parts.length} Parts inside the main guide`);
console.log(`  ${todo} todo/verify markers on ${fullMarked.length + (homeMarks ? 1 : 0)} finished pages, left in the copy for review`);
if (missing.length) console.log(`! in the staging table but not exported: ${missing.join(', ')}`);
