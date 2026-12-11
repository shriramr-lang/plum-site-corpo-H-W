// <mount>/llms.txt: what this guide is and a map of its finished pages, each
// with its Markdown edition, for AI assistants. https://llmstxt.org
import type { APIRoute } from 'astro';
import { home, indexable } from '../lib/content';
import { canonical, SECTIONS, LAW_DATE } from '../lib/site';
import { textResponse } from '../lib/agent';
export const GET: APIRoute = () => {
  const live = indexable();
  const group = (key: string) => live.filter((p) => (key ? p.section === key : !SECTIONS.some((s) => s.key && s.key === p.section)));
  const line = (p: { h1Text: string; path: string; description: string }) => `- [${p.h1Text}](${canonical(p.path)}): ${p.description} Markdown: ${canonical(`md/${p.path}.md`)}`;
  const blocks = SECTIONS.map((s) => {
    const items = group(s.key);
    return items.length ? `## ${s.key ? s.label : 'Guides and deep dives'}\n\n${items.map(line).join('\n')}` : '';
  }).filter(Boolean);
  const body = [
    `# Corporate Health and Wellness in India`,
    '',
    `> ${home.description} A Plum guide for HR teams. General information, not legal, tax or medical advice. Laws stated as of ${LAW_DATE}.`,
    '',
    `The main guide: ${canonical('')} (Markdown: ${canonical('index.md')})`,
    `Built on Plum data from 15,312 health plans and 5.2 lakh claims (The Standard of Employee Benefits 2026–27: https://www.plumhq.com/standard-of-employee-benefits).`,
    '',
    ...blocks.flatMap((b) => [b, '']),
  ].join('\n');
  return textResponse(body);
};
