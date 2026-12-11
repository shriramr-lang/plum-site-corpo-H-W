// Every other page in Markdown: <mount>/md/<path>.md
import type { APIRoute } from 'astro';
import { livePages, pageByPath, isLive, markdownOf } from '../../lib/content';
import { canonical } from '../../lib/site';
import { mdResponse, notFound } from '../../lib/agent';
export function getStaticPaths() {
  return livePages().map((p) => ({ params: { slug: p.path } }));
}
export const GET: APIRoute = ({ params }) => {
  const p = pageByPath(params.slug ?? '');
  const md = p && isLive(p) ? markdownOf(p.path) : undefined;
  return md ? mdResponse(md, canonical(p!.path)) : notFound();
};
