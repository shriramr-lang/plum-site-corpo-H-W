// <mount>/sitemap.xml: the main guide and every finished page (never outlines
// or Markdown). Listed in plumhq.com's robots.txt at launch.
import type { APIRoute } from 'astro';
import { indexable } from '../lib/content';
import { canonical, MODIFIED } from '../lib/site';
import { textResponse } from '../lib/agent';
export const GET: APIRoute = () => {
  const urls = ['', ...indexable().map((p) => p.path)];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url><loc>${canonical(u)}</loc><lastmod>${MODIFIED}</lastmod></url>`).join('\n') + '\n</urlset>\n';
  return textResponse(body, 'application/xml');
};
