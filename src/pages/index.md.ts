// The main guide in Markdown: <mount>/index.md
import type { APIRoute } from 'astro';
import { markdownOf } from '../lib/content';
import { canonical } from '../lib/site';
import { mdResponse } from '../lib/agent';
export const GET: APIRoute = () => mdResponse(markdownOf('') ?? '', canonical(''));
