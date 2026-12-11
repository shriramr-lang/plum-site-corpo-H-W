#!/usr/bin/env node
/**
 * version-assets: content hashes for the CSS and JS in public/, written to
 * src/lib/asset-versions.json and used as ?v=<hash> on every reference.
 *
 * Cloudflare caches every plumhq.com URL for 4 hours and ignores the app's
 * cache headers, so a changed file needs a new URL to show up straight away.
 * Webflow Cloud ignores custom build scripts: run this after editing any of
 * these files and commit the JSON. `npm run check` fails if it is stale.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FILES = ['plum-chrome/chrome.css', 'guide.css', 'site.css', 'site.js'];
/** Part of every hash. Bump it to give every file a new URL even when its
 *  content hasn't changed (a browser or a Cloudflare edge holding a bad copy). */
export const RELEASE = '2026-12-11';

export function hashes() {
  return Object.fromEntries(
    FILES.map((f) => [f, createHash('sha256').update(RELEASE).update(fs.readFileSync(path.join(APP, 'public', f))).digest('hex').slice(0, 10)]),
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = path.join(APP, 'src/lib/asset-versions.json');
  fs.writeFileSync(out, JSON.stringify(hashes(), null, 2) + '\n');
  console.log('✓ src/lib/asset-versions.json');
}
