# Corporate Health and Wellness in India

Plum's guide for HR teams on employee healthcare in India, built as an Astro app for
**Webflow Cloud**, to be mounted at `https://www.plumhq.com/corporate-wellness`.

It is a rebuild of the staging artifact *Corporate Health and Wellness in India (staging)*
(182 pages: the main guide, 59 full drafts and hubs, 122 outline pages) in the design of
[the India Employee Benefits Stack](https://www.plumhq.com/india-benefits-stack): the
plumhq.com navbar and footer, the coral hero, the sticky section strip, the dock with
"Summarise with AI", the same type, colours, tables and accordions.

**Status: review draft. Not deployed, not indexed.** `REVIEW` is on in `src/lib/site.ts`
(see [Review mode](#review-mode)). Nothing has been pushed to Webflow Cloud and no
robots.txt, llms.txt or Search Console change has been made.

## Run it locally

Needs Node 22.12 or later.

```bash
npm install
npm run dev        # http://localhost:4321/corporate-wellness
```

```bash
npm run build && npm run check   # static build in dist/, then the audit (must end "0 errors")
```

## What's where

| Path | What it is |
| --- | --- |
| `src/content/pages/**.html` | Each page's body, converted from the artifact (`index.html` is the main guide) |
| `src/content/md/**.md` | The same pages in Markdown, for AI assistants |
| `src/data/pages.json` | Every page: title, description, breadcrumbs, sections, status, level, phase |
| `src/data/home.json` | The main guide's hero, key numbers, the four guide cards, contents, FAQ |
| `src/data/search.json` | The index behind "Search the guide" |
| `src/lib/site.ts` | Mount path, review switch, analytics IDs, the guide's sections |
| `src/lib/content.ts` | Loads the content; `render()` fills in the mount path and, once published, unlinks outlines |
| `src/lib/schema.ts` | JSON-LD (`Organization`/`WebSite` reuse the plumhq.com homepage `@id`s) |
| `src/layouts/Page.astro` | Head (SEO, analytics), navbar, hero slot, section strip, call to action, footer, dock |
| `src/components/` | Heroes (with the stack board), section strip, search, share, dock, call to action |
| `src/chrome/` | The plumhq.com navbar, footer and nav script (from the India Employee Benefits Stack) |
| `src/pages/` | Routes: `index`, `[...slug]` (every other page), `staging`, `404`, `index.md`, `md/[...slug].md`, `sitemap.xml`, `llms.txt`, `search.json` |
| `public/guide.css` | Fonts, tokens and shared components, from the India Employee Benefits Stack |
| `public/site.css`, `public/site.js` | Layout, this guide's blocks, scrollspy, search, share, dock, dataLayer events |
| `public/og/` | Share images (main guide and one per section) |
| `scripts/` | `import-artifact`, `make-og`, `version-assets`, `check-build` |

## Updating the copy

The artifact is the source. Export its files (the folder with its `index.html`,
`<path>/index.html` for every page, `staging/index.html`), then:

```bash
npm run import -- <export-folder>
npm run build && npm run check
```

The importer only restructures: it rewrites links to work under the mount, adds the
section labels, accordions, card lists and table labels, and leaves every word (and every
`todo`/`verify` marker) as written. Commit what it writes: Webflow Cloud runs only
`astro build`.

The export used for the current build is kept in `content-src/export/`, so
`npm run import -- content-src/export` rebuilds the content without the artifact.

Pages rewritten in this repo live in `content-src/overrides/`, in the export's own
format (same path, e.g. `content-src/overrides/index.html` for the main guide). A file
there wins over the export's copy, so a newer export never overwrites those edits. The
main guide (UMB-00) is edited there: the short answer, the starting-point cards, the
expanded Part 8 (what a program includes, why programs go unused, ten questions for
providers, costs, evidence) and five more quick answers.

After editing anything in `public/*.css` or `public/site.js`, run `npm run assets` and
commit `src/lib/asset-versions.json` (plumhq.com's Cloudflare caches every URL for hours;
the `?v=` hash gives changed files a new URL). `npm run og` redraws the share images.

## Review mode

`REVIEW = true` in `src/lib/site.ts`:

- every page is `noindex` and a bar under the navbar links to **`/staging`**, the status of
  every page (part, ID, level, status, phase);
- outline pages render, with their briefs and planned outlines;
- `todo` and `verify` markers in the copy show as yellow tags.

Set it to `false` to publish: outline pages answer 404, links to them become plain text and
their cards drop out of Related lists, `/staging` answers 404, finished pages become
indexable, and `npm run check` fails while a finished page still has a marker (211 today, on 55 pages:
author and reviewer names, legal sign-offs, IRDAI lines, figures to verify). The sitemap
and `llms.txt` list finished pages only, in either mode.

## Analytics

As on the other plumhq.com Webflow Cloud apps: plumhq.com's GTM container (`GTM-NRWNV4G`,
only on plumhq.com hosts) and Ahrefs Web Analytics. GA4 and Factors come through GTM, never
directly. `public/site.js` pushes to the dataLayer, each event with `page` and `detail`:

| Event | When | `detail` |
| --- | --- | --- |
| `cta_click` | A "Get a quote" button | `dock`, `cta_band`, `plum_block` |
| `ai_summary_click` | A "Summarise with AI" icon | `chatgpt`, `claude`, `perplexity`, `gemini` |
| `share_click` | A share button | `copy`, `native`, `linkedin`, `whatsapp`, `x`, `email` |
| `search_select` | A search result opened | the query |

"Get a quote" links carry no UTM tags (same site: they would restart the GA4 session).
GTM needs a Custom Event trigger for these four names before they reach GA4.

## Deploying (not done yet)

Follow the webflow-cloud-app skill's phases 5 and 6 when the copy is signed off: turn
`REVIEW` off, `npm run build && npm run check`, push to the branch the Webflow Cloud
environment deploys, create the app and environment with mount
`/corporate-wellness`, publish the Webflow site once, then add the sitemap line
to robots.txt and this app to the root llms.txt, and submit the sitemap in Search Console.
`TODO.md` has the full list.
