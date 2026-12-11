# Before this goes live

## Copy (in the artifact, then re-import)

- [ ] Resolve the 211 `todo` and `verify` markers on the 55 finished pages that have them. `npm run check` lists
      them per page once `REVIEW` is off. The main ones:
  - [ ] Author name and role on the main guide (“By … , Plum”), reviewer names on every
        “Reviewed by” / “Medically reviewed by” line.
  - [ ] Legal sign-off: the 40+ rule (Part 1, the check-ups guide, the state tracker, the
        rule checker), the Mental Healthcare Act section, ESIC/insurance statements.
  - [ ] IRDAI line in each “How Plum does this” block (the plumhq.com footer already
        carries Plum's IRDAI registration, No. 897).
  - [ ] `Verify` figures (e.g. the 71% Plum health camp figure, claims data).
- [ ] Decide which outline pages (122) ship later; they stay out of search and the sitemap
      until written.
- [ ] Titles over ~60 characters on five pages (see `npm run check` warnings).

## Product decisions

- [ ] Confirm the mount path `/corporate-health-and-wellness` (one constant in
      `src/lib/site.ts` plus the npm scripts and `scripts/check-build.mjs`) and that no
      Webflow page or CMS item already uses it.
- [ ] The call to action goes to plumhq.com/get-quote. Swap in a HubSpot form if the
      healthcare team wants leads captured on the page, as the India Employee Benefits
      Stack does for MNCs.
- [ ] A named author (Person schema, byline photo) if there will be one, as on the India
      Employee Benefits Stack.

## Launch (webflow-cloud-app skill, phases 5–6)

- [ ] `REVIEW = false` in `src/lib/site.ts`; `npm run build && npm run check` ends “0 errors”.
- [ ] GitHub branch for Webflow Cloud; Webflow Cloud app + environment, mount
      `/corporate-health-and-wellness`; publish the Webflow site once.
- [ ] `curl -sI "https://www.plumhq.com/corporate-health-and-wellness?cb=$RANDOM"` → 200.
- [ ] robots.txt: `Sitemap: https://www.plumhq.com/corporate-health-and-wellness/sitemap.xml`.
- [ ] Root llms.txt: add this guide. Publish the site.
- [ ] Search Console: submit the sitemap, inspect the main guide, request indexing.
- [ ] GTM: Custom Event trigger for `cta_click|ai_summary_click|share_click|search_select`
      and a GA4 event tag with Data Layer Variables `page` and `detail`.
- [ ] Link to the guide from plumhq.com (health check-ups, TeleHealth, mental health
      product pages, the India Employee Benefits Stack).
