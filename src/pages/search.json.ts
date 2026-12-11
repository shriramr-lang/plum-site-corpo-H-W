// <mount>/search.json: the index behind "Search the guide" (titles, paths,
// sections). Outlines are left out once published.
import type { APIRoute } from 'astro';
import search from '../data/search.json';
import { REVIEW } from '../lib/site';
export const GET: APIRoute = () => {
  const items = (search as { t: string; u: string; p: string; s: string }[]).filter((x) => REVIEW || x.s !== 'outline');
  return new Response(JSON.stringify(items), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Robots-Tag': 'noindex' } });
};
