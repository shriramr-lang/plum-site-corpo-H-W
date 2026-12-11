// JSON-LD, one @graph per page. Organization and WebSite reuse the homepage's
// @ids so search engines merge them into one entity. Every claim here is also
// visible on the page: FAQPage repeats the on-page questions word for word.
import { ORIGIN, ENTITY, SOCIAL, canonical } from './site';
import type { Faq } from './content';

interface GraphInput {
  path: string;
  title: string;
  headline: string;
  description: string;
  datePublished: string;
  dateModified: string;
  image: string;
  imageAlt: string;
  crumbs: { name: string; path: string }[];
  about?: string[];
  faq?: Faq[];
  sections?: { id: string; name: string }[];
  partOf?: boolean;            // a page inside the guide (not the main guide itself)
  citeSoeb?: boolean;
  term?: { name: string; description: string };   // glossary pages
  wordCount?: number;
}

export function graph(g: GraphInput) {
  const url = canonical(g.path);
  const id = (frag: string) => `${url}#${frag}`;
  const nodes: Record<string, unknown>[] = [
    { '@type': 'Organization', '@id': ENTITY.organization, name: 'Plum', url: ORIGIN, logo: { '@type': 'ImageObject', url: ENTITY.logo }, sameAs: SOCIAL.sameAs },
    { '@type': 'WebSite', '@id': ENTITY.website, url: ORIGIN, name: 'Plum', publisher: { '@id': ENTITY.organization } },
    {
      '@type': 'WebPage', '@id': id('webpage'), url, name: g.title, description: g.description, inLanguage: 'en-IN',
      isPartOf: { '@id': ENTITY.website }, breadcrumb: { '@id': id('breadcrumb') }, primaryImageOfPage: { '@id': id('primaryimage') },
      mainEntity: { '@id': id('article') }, datePublished: g.datePublished, dateModified: g.dateModified,
    },
    { '@type': 'ImageObject', '@id': id('primaryimage'), url: g.image, contentUrl: g.image, width: 1200, height: 630, caption: g.imageAlt },
    {
      '@type': 'Article', '@id': id('article'), headline: g.headline, description: g.description, inLanguage: 'en-IN',
      author: { '@id': ENTITY.organization }, publisher: { '@id': ENTITY.organization }, mainEntityOfPage: { '@id': id('webpage') },
      image: { '@id': id('primaryimage') }, datePublished: g.datePublished, dateModified: g.dateModified,
      audience: { '@type': 'BusinessAudience', audienceType: 'HR and people teams in India' },
      spatialCoverage: { '@type': 'Country', name: 'India' },
      ...(g.wordCount ? { wordCount: g.wordCount } : {}),
      ...(g.about?.length ? { about: g.about.map((name) => ({ '@type': 'Thing', name })) } : {}),
      ...(g.citeSoeb ? { citation: { '@type': 'Report', name: 'The Standard of Employee Benefits 2026–27', url: `${ORIGIN}/standard-of-employee-benefits`, publisher: { '@id': ENTITY.organization } } } : {}),
      ...(g.partOf ? { isPartOf: { '@type': 'Article', name: 'Corporate Health and Wellness in India: the complete guide', url: canonical('') } } : {}),
      ...(g.sections?.length ? { hasPart: g.sections.map((s) => ({ '@type': 'WebPageElement', name: s.name, url: id(s.id), cssSelector: `#${s.id}` })) } : {}),
    },
    {
      '@type': 'BreadcrumbList', '@id': id('breadcrumb'),
      itemListElement: g.crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: canonical(c.path) })),
    },
  ];
  if (g.faq?.length) {
    nodes.push({
      '@type': 'FAQPage', '@id': id('faq'), isPartOf: { '@id': id('webpage') },
      mainEntity: g.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    });
  }
  if (g.term) {
    nodes.push({
      '@type': 'DefinedTerm', '@id': id('term'), name: g.term.name, description: g.term.description,
      inDefinedTermSet: { '@type': 'DefinedTermSet', name: 'Corporate wellness and health insurance glossary', url: canonical('glossary') },
    });
  }
  return { '@context': 'https://schema.org', '@graph': nodes };
}

/** JSON for a <script type="application/ld+json">, safe inside HTML. */
export const serialize = (o: unknown) => JSON.stringify(o).replace(/</g, '\\u003c');
