#!/usr/bin/env node
/**
 * make-og: the 1200×630 share images, one for the main guide and one per
 * guide section, in the guide's own design (coral ground, GT Alpina headline,
 * the employee health stack on the stack board).
 *
 *   npm run og
 *
 * Writes public/og/<name>.jpg (commit them). Renders with resvg from the
 * app's own fonts: the WOFF 1.0 files are unpacked to plain sfnt in memory
 * (resvg reads TTF/OTF only). PNG → JPEG with macOS `sips` or ImageMagick.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ── WOFF 1.0 → sfnt ──────────────────────────────────────────────────────
function woffToSfnt(buf) {
  if (buf.toString('ascii', 0, 4) !== 'wOFF') throw new Error('not WOFF 1.0');
  const flavor = buf.readUInt32BE(4), n = buf.readUInt16BE(12);
  const tables = [];
  for (let i = 0; i < n; i++) {
    const o = 44 + i * 20;
    const t = { tag: buf.toString('ascii', o, o + 4), off: buf.readUInt32BE(o + 4), comp: buf.readUInt32BE(o + 8), orig: buf.readUInt32BE(o + 12), sum: buf.readUInt32BE(o + 16) };
    const raw = buf.subarray(t.off, t.off + t.comp);
    t.data = t.comp < t.orig ? zlib.inflateSync(raw) : raw;
    tables.push(t);
  }
  let pow = 1, sel = 0; while (pow * 2 <= n) { pow *= 2; sel++; }
  const head = Buffer.alloc(12 + n * 16);
  head.writeUInt32BE(flavor, 0); head.writeUInt16BE(n, 4); head.writeUInt16BE(pow * 16, 6); head.writeUInt16BE(sel, 8); head.writeUInt16BE(n * 16 - pow * 16, 10);
  let offset = head.length; const bodies = [];
  tables.forEach((t, i) => {
    const r = 12 + i * 16;
    head.write(t.tag, r, 'ascii'); head.writeUInt32BE(t.sum, r + 4); head.writeUInt32BE(offset, r + 8); head.writeUInt32BE(t.data.length, r + 12);
    const pad = (4 - (t.data.length % 4)) % 4;
    bodies.push(t.data, Buffer.alloc(pad)); offset += t.data.length + pad;
  });
  return Buffer.concat([head, ...bodies]);
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chw-og-'));
const font = (src, name) => { const out = path.join(tmp, name); fs.writeFileSync(out, woffToSfnt(fs.readFileSync(path.join(APP, src)))); return out; };
const fontFiles = [
  font('public/fonts/GT-Alpina-Standard-Regular.woff', 'alpina-400.ttf'),
  font('public/fonts/GT-Alpina-Standard-Light-Italic.woff', 'alpina-300i.ttf'),
  font('public/fonts/PassengerSans-Regular.woff', 'passenger-400.ttf'),
  font('node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff', 'plex-500.ttf'),
];

// ── Drawing ──────────────────────────────────────────────────────────────
const C = { coral: '#FF4052', cream: '#FFFAF2', board: '#1D0716', top: '#2F1428', bot: '#28101F', dim: '#A68A9B' };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const logoPaths = fs.readFileSync(path.join(APP, 'src/chrome/navbar.html'), 'utf8')
  .match(/<svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 95 30"[\s\S]*?<\/svg>/)[0]
  .match(/<path d="[^"]+"/g).map((p) => p.slice(9, -1));
const logo = (x, y, h, color) => `<g transform="translate(${x} ${y}) scale(${h / 30})" fill="${color}">${logoPaths.map((d) => `<path d="${d}"/>`).join('')}</g>`;
const eyebrow = (t, y = 150) => `<text x="72" y="${y}" font-family="IBM Plex Mono" font-weight="500" font-size="17" letter-spacing="2.5" fill="${C.cream}" opacity=".9">${esc(t)}</text>`;

// The stack, as on the page: five layers on the legal floor; one layer lit.
const LAYERS = [
  { key: 'insurance', y: 262, f: ['#ffebdb', '#f2c8ab', '#e2ab89'] },
  { key: 'health-check-ups', y: 208, f: ['#ffbf21', '#e7a50a', '#c98c00'] },
  { key: 'telehealth', y: 154, f: ['#5fb0e6', '#429cd8', '#2c7fb6'] },
  { key: 'mental-health', y: 100, f: ['#ff6a78', '#ff4052', '#d42a3d'] },
  { key: 'preventive-care', y: 46, f: ['#a9d04d', '#92bd33', '#6f9520'] },
];
function stackBoard(x, y, w, h, lit) {
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="${C.board}"/>`;
  s += `<text x="${x + 28}" y="${y + 42}" font-family="IBM Plex Mono" font-weight="500" font-size="16" letter-spacing="5" fill="${C.cream}">THE EMPLOYEE HEALTH STACK</text>`;
  const scale = 0.92, ox = x + (w - 364 * scale) / 2 - 28 * scale, oy = y + 64 - 34 * scale;
  s += `<g transform="translate(${ox} ${oy}) scale(${scale})">`;
  s += `<g transform="translate(0,300)"><polygon fill="#4A1F3C" points="210,0 392,91 210,182 28,91"/><polygon fill="#3A1830" points="28,91 210,182 210,190 28,99"/><polygon fill="#2F1428" points="210,182 392,91 392,99 210,190"/></g>`;
  for (const l of LAYERS) {
    const o = !lit || l.key === lit ? 1 : 0.28;
    s += `<g transform="translate(0,${l.y})" opacity="${o}"><polygon fill="${l.f[0]}" points="210,0 380,85 210,170 40,85"/><polygon fill="${l.f[1]}" points="40,85 210,170 210,204 40,119"/><polygon fill="${l.f[2]}" points="210,170 380,85 380,119 210,204"/></g>`;
  }
  return s + '</g>';
}
const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="${C.coral}"/>${inner}</svg>`;
const title = (lines, size = 80) => `<text font-family="GT Alpina" fill="${C.cream}" font-size="${size}" letter-spacing="-3">${lines.map((l, i) => `<tspan x="68" y="${250 + i * Math.round(size * 1.06)}"${l.italic ? ' font-style="italic" font-weight="300"' : ''}>${esc(l.t)}</tspan>`).join('')}</text>`;
const lines = (ts, y = 520) => ts.map((t, i) => `<text x="72" y="${y + i * 40}" font-family="Passenger Sans" font-size="24" fill="${C.cream}" opacity=".92">${esc(t)}</text>`).join('');

const EYEBROW = 'CORPORATE HEALTH AND WELLNESS IN INDIA';
const page = (head, sub, lit) => svg(logo(72, 60, 34, C.cream) + eyebrow(EYEBROW) + title(head) + lines(sub) + stackBoard(700, 120, 440, 430, lit));
const images = {
  guide: svg(logo(72, 60, 34, C.cream) + eyebrow('THE COMPLETE GUIDE FOR HR TEAMS') +
    title([{ t: 'Corporate' }, { t: 'Health and', italic: true }, { t: 'Wellness', italic: true }, { t: 'in India' }], 78) +
    lines(['What the law asks, what to offer, what it costs.'], 566) + stackBoard(700, 120, 440, 430, '')),
  'health-check-ups': page([{ t: 'Annual health' }, { t: 'check-ups', italic: true }], ['Who needs one, what to test at each age,', 'and how to get people to book.'], 'health-check-ups'),
  telehealth: page([{ t: 'TeleHealth' }, { t: 'for employees', italic: true }], ['Doctor access for employees and families,', 'compared with OPD cover and clinic visits.'], 'telehealth'),
  'mental-health': page([{ t: 'Mental health' }, { t: 'at work', italic: true }], ['EAPs, therapy, manager training,', 'and how to tell if support is used.'], 'mental-health'),
  'preventive-care': page([{ t: 'Preventive' }, { t: 'care at work', italic: true }], ['Diabetes, heart health and lifestyle risks,', 'caught early and followed up.'], 'preventive-care'),
  research: page([{ t: 'Research' }, { t: 'and reports', italic: true }], ["Plum's research on employee health", 'and the statistics behind the guide.'], ''),
  tools: page([{ t: 'Tools for HR' }], ['Tools that answer one HR question each.'], ''),
  glossary: page([{ t: 'The glossary' }], ['Plain-English definitions of the terms', 'HR meets in employee health and insurance.'], 'insurance'),
};

const toJpeg = (png, jpg) => {
  try { execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '86', png, '--out', jpg], { stdio: 'ignore' }); return; } catch {}
  execFileSync('convert', [png, '-quality', '86', jpg], { stdio: 'ignore' });
};
fs.mkdirSync(path.join(APP, 'public/og'), { recursive: true });
for (const f of fs.readdirSync(path.join(APP, 'public/og'))) if (!images[f.replace(/\.jpg$/, '')]) fs.rmSync(path.join(APP, 'public/og', f));
for (const [name, s] of Object.entries(images)) {
  const png = new Resvg(s, { fitTo: { mode: 'width', value: 1200 }, font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Passenger Sans' } }).render().asPng();
  const pngPath = path.join(tmp, `${name}.png`), jpg = path.join(APP, `public/og/${name}.jpg`);
  fs.writeFileSync(pngPath, png);
  toJpeg(pngPath, jpg);
  console.log(`✓ public/og/${name}.jpg  ${Math.round(fs.statSync(jpg).size / 1024)} KB`);
}
fs.rmSync(tmp, { recursive: true, force: true });
