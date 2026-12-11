// Responses for AI assistants and crawlers: Markdown editions, llms.txt.
export const mdResponse = (body: string, canonicalUrl: string) =>
  new Response(body, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Link': `<${canonicalUrl}>; rel="canonical"`,
      'X-Robots-Tag': 'noindex',
    },
  });
export const textResponse = (body: string, type = 'text/plain') =>
  new Response(body, { headers: { 'Content-Type': `${type}; charset=utf-8` } });
export const notFound = () => new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
