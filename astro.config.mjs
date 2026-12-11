// @ts-check
import { defineConfig } from 'astro/config';

// Webflow Cloud owns the deployment settings. At build time it sets `base` and
// `build.assetsPrefix` from the environment's mount path, adds the Cloudflare
// adapter and switches `output` to 'server'. Its docs say not to declare any of
// those here, so this file stays almost empty on purpose.
//
// Locally the npm scripts pass `--base /corporate-health-and-wellness`, so dev,
// preview and a static build reproduce the production URLs.
//
// No page has a `prerender` export: on Webflow Cloud every page renders on
// demand in the Worker, which keeps the mount path out of the trailing-slash
// redirect loop. Never set trailingSlash: 'always' for the same reason.
export default defineConfig({
  site: 'https://www.plumhq.com',
  build: { format: 'file' },
});
