#!/usr/bin/env node
/**
 * Refreshes data/hubs.kml from the Seattle NeighborLink Map (Google My Maps).
 *
 *   npm run update:hubs              download, show what changed, ask, then save
 *   npm run update:hubs -- --dry-run show what changed and stop
 *   npm run update:hubs -- --yes     save without asking
 *   npm run update:hubs -- --file x.kml   compare against a KML on disk instead
 *
 * The whole export is kept, every layer, exactly as Google serves it. The Hub
 * Finder reads only the "Sector Hubs" layers today, but the others (Block
 * Watch, SNAP & MYN, CERT) stay in the file so they can be used later.
 *
 * Nothing is committed: review `git diff data/hubs.kml` and commit yourself.
 *
 * Photos attached to places on the map are not kept: the site doesn't use
 * them, and Google signs their links afresh on every download, so leaving
 * them in would make an unchanged map look different every time. With them
 * gone, the saved file changes only when the map does.
 */

import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';

const MAP_ID = '1mtS4LK_-BMm2TqP2su-Y1cIZUOk';
const EXPORT_URL = `https://www.google.com/maps/d/kml?mid=${MAP_ID}&forcekml=1`;

const ROOT = new URL('..', import.meta.url).pathname;
const KML_FILE = join(ROOT, 'data/hubs.kml');

/* A drop bigger than this, in any layer or overall, gets a loud warning
   before the save prompt: more often a slip in the map than a real change. */
const SHRINK_WARN = 0.10;

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const DRY_RUN = flag('--dry-run');
const YES = flag('--yes') || flag('-y');
const fileArg = args.includes('--file') ? args[args.indexOf('--file') + 1] : null;

const c = process.stdout.isTTY
  ? { red: s => `\x1b[31m${s}\x1b[0m`, green: s => `\x1b[32m${s}\x1b[0m`,
      yellow: s => `\x1b[33m${s}\x1b[0m`, bold: s => `\x1b[1m${s}\x1b[0m`, dim: s => `\x1b[2m${s}\x1b[0m` }
  : { red: s => s, green: s => s, yellow: s => s, bold: s => s, dim: s => s };

function fail(msg) {
  console.error(c.red(`\n✗ ${msg}`));
  console.error('  data/hubs.kml was not changed.');
  process.exit(1);
}

/* --- Reading the KML --------------------------------------------------
   Google's My Maps export has a fixed, flat shape: Document > Folder >
   Placemark, no nested folders. Plain pattern matching is enough and keeps
   the script free of an XML dependency. */

const unwrap = (s) => {
  const t = (s ?? '').trim();
  const m = t.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/);
  return (m ? m[1] : t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
                         .replace(/&apos;/g, "'").replace(/&amp;/g, '&')).trim();
};
const firstTag = (xml, tag) => unwrap(xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1]);

/* Removes photos: the gx_media_links field Google adds to a place with a
   photo, and the <img> it puts at the top of that place's popup text. */
function stripPhotos(text) {
  let photos = 0;
  const out = text
    .replace(/\n?[ \t]*<Data name="gx_media_links">\s*<value>[\s\S]*?<\/value>\s*<\/Data>/g, () => { photos++; return ''; })
    .replace(/<img [^>]*src="https:\/\/lh\d\.googleusercontent\.com\/[^"]*"[^>]*>(?:<br\s*\/?>)*/g, '');
  return { text: out, photos };
}

function parseKml(text) {
  if (!/<kml[\s>]/.test(text) || !/<Document>/.test(text)) {
    throw new Error('This is not a KML file.');
  }
  const layers = new Map();
  for (const [, body] of text.matchAll(/<Folder>([\s\S]*?)<\/Folder>/g)) {
    const layerName = firstTag(body.replace(/<Placemark>[\s\S]*?<\/Placemark>/g, ''), 'name');
    const places = new Map();
    for (const [, pm] of body.matchAll(/<Placemark>([\s\S]*?)<\/Placemark>/g)) {
      const name = firstTag(pm, 'name') || '(unnamed)';
      const fields = {};
      for (const [, key, val] of pm.matchAll(/<Data name="([^"]*)">\s*<value>([\s\S]*?)<\/value>/g)) {
        fields[key] = unwrap(val);
      }
      const desc = firstTag(pm, 'description');
      if (desc) fields['(popup text)'] = desc;
      const style = firstTag(pm, 'styleUrl');
      if (style) fields['(icon)'] = style.replace(/^#/, '').replace(/-(normal|highlight)$/, '');
      const coords = firstTag(pm, 'coordinates').replace(/\s+/g, ' ');
      const isPoint = /<Point>/.test(pm);
      fields['(location)'] = isPoint ? coords.split(',').slice(0, 2).join(', ') : `shape, ${coords.split(' ').length} points`;
      if (!isPoint) fields['(shape)'] = coords;

      // Two places with the same name in one layer: keep both, numbered.
      let key = name, n = 2;
      while (places.has(key)) key = `${name} (#${n++})`;
      places.set(key, fields);
    }
    layers.set(layerName, places);
  }
  if (layers.size === 0) throw new Error('The file has no map layers in it.');
  return { title: firstTag(text, 'name'), layers };
}

/* --- Describing the differences --------------------------------------- */

const oneLine = (s) => s.replace(/<br\s*\/?>/gi, ' / ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

/* Short values are shown whole; long ones (popup text) as just the part that
   changed, with a little context on each side. */
function describeChange(before, after) {
  const a = oneLine(before), b = oneLine(after);
  if (a.length <= 90 && b.length <= 90) {
    return `${c.red(a ? `"${a}"` : '(empty)')} → ${c.green(b ? `"${b}"` : '(empty)')}`;
  }
  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  let s = 0;
  while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  const ctx = 25, cut = (t) => (t.length > 120 ? `${t.slice(0, 120)}…` : t);
  const pre = p > ctx ? `…${a.slice(p - ctx, p)}` : a.slice(0, p);
  const postA = a.slice(a.length - s, a.length - s + ctx), postB = b.slice(b.length - s, b.length - s + ctx);
  return `\n          ${c.dim(pre)}${c.red(`[-${cut(a.slice(p, a.length - s))}-]`)}${c.dim(postA)}` +
         `\n          ${c.dim(pre)}${c.green(`[+${cut(b.slice(p, b.length - s))}+]`)}${c.dim(postB)}`;
}

function showFields(fields) {
  for (const [k, v] of Object.entries(fields)) {
    if (k === '(shape)' || k === '(popup text)') continue;
    const t = oneLine(v);
    if (t) console.log(`        ${k}: ${t.length > 100 ? `${t.slice(0, 100)}…` : t}`);
  }
}

function compare(oldMap, newMap) {
  let changes = 0;
  const warnings = [];
  const allLayers = [...new Set([...oldMap.layers.keys(), ...newMap.layers.keys()])];

  for (const layer of allLayers) {
    const before = oldMap.layers.get(layer), after = newMap.layers.get(layer);
    if (!after) {
      console.log(`\n${c.bold(layer)}  ${c.red(`layer removed (had ${before.size} places)`)}`);
      warnings.push(`The "${layer}" layer is gone from the map, with all ${before.size} of its places.`);
      changes++;
      continue;
    }
    const lines = [];
    const out = (s) => lines.push(s);
    if (!before) { out(`  ${c.green(`new layer with ${after.size} places`)}`); changes++; }
    const was = before ?? new Map();

    for (const [name, fields] of after) {
      if (!was.has(name)) { out(c.green(`  + ${name}`)); out(() => showFields(fields)); changes++; continue; }
      const old = was.get(name);
      const keys = [...new Set([...Object.keys(old), ...Object.keys(fields)])]
        .filter(k => k !== '(shape)' && (old[k] ?? '') !== (fields[k] ?? ''));
      // The popup text repeats the place's fields, so it only earns a line of
      // its own when it is the one thing that changed.
      if (keys.length > 1 && keys.includes('(popup text)')) keys.splice(keys.indexOf('(popup text)'), 1);
      const shapeMoved = (old['(shape)'] ?? '') !== (fields['(shape)'] ?? '');
      if (keys.length || shapeMoved) {
        out(c.yellow(`  ~ ${name}`));
        changes++;
        for (const k of keys) out(`        ${k}: ${describeChange(old[k] ?? '', fields[k] ?? '')}`);
        if (shapeMoved && !keys.includes('(location)')) out('        (shape): outline redrawn');
      }
    }
    for (const name of was.keys()) if (!after.has(name)) { out(c.red(`  − ${name}`)); changes++; }

    if (lines.length) {
      const count = before ? `${before.size} → ${after.size} places` : `${after.size} places`;
      console.log(`\n${c.bold(layer)}  ${c.dim(count)}`);
      for (const l of lines) typeof l === 'function' ? l() : console.log(l);
    }
    if (before && after.size < before.size * (1 - SHRINK_WARN)) {
      warnings.push(`"${layer}" shrank from ${before.size} to ${after.size} places.`);
    }
  }
  return { changes, warnings };
}

const total = (m) => [...m.layers.values()].reduce((n, l) => n + l.size, 0);

/* --- Main -------------------------------------------------------------- */

let freshText;
if (fileArg) {
  if (!existsSync(fileArg)) fail(`No such file: ${fileArg}`);
  freshText = readFileSync(fileArg, 'utf8');
  console.log(`Reading ${fileArg}`);
} else {
  console.log('Downloading the NeighborLink Map from Google My Maps…');
  let res;
  try {
    res = await fetch(EXPORT_URL, { signal: AbortSignal.timeout(60_000) });
  } catch (e) {
    fail(`Could not reach Google (${e.cause?.code ?? e.message}).`);
  }
  if (!res.ok) fail(`Google answered ${res.status} ${res.statusText}. Is the map still shared publicly?`);
  freshText = await res.text();
}

const stripped = stripPhotos(freshText);
freshText = stripped.text;

let fresh;
try { fresh = parseKml(freshText); } catch (e) { fail(`The download doesn't look like the map. ${e.message}`); }
if (![...fresh.layers.keys()].some(n => /Sector Hubs/i.test(n))) {
  fail('The download has no "Sector Hubs" layers, which the Hub Finder needs. Was a layer renamed?');
}

const currentText = existsSync(KML_FILE) ? readFileSync(KML_FILE, 'utf8') : '';
const oldPhotos = stripPhotos(currentText).photos;
// Compare with photos taken out of both sides, so removing them isn't a "change" to every place that had one.
const current = currentText ? parseKml(stripPhotos(currentText).text) : { title: '', layers: new Map() };

console.log(`\n${c.bold(fresh.title || 'Map')}: ${total(fresh)} places in ${fresh.layers.size} layers` +
            c.dim(` (data/hubs.kml has ${total(current)} in ${current.layers.size})`));

const { changes, warnings } = compare(current, fresh);

if (!changes && freshText === currentText) {
  console.log(c.green('\n✓ No changes. The map matches data/hubs.kml.'));
  process.exit(0);
}
if (!changes) {
  console.log(oldPhotos
    ? `\nNo changes to any place. Only ${oldPhotos} photo${oldPhotos === 1 ? '' : 's'} will be removed from data/hubs.kml.`
    : '\nNo changes to any place, only to how the file is laid out.');
}

const hubs = (m) => [...m.layers].filter(([n]) => /Sector Hubs/i.test(n)).reduce((k, [, l]) => k + l.size, 0);
if (changes) {
  console.log(`\n${c.bold(`${changes} change${changes === 1 ? '' : 's'}.`)} Sector hubs: ${hubs(current)} → ${hubs(fresh)}.`);
  console.log(c.dim('Legend: + added   − removed   ~ changed   [-old-] [+new+]'));
}
if (stripped.photos) console.log(c.dim(`${stripped.photos} photo${stripped.photos === 1 ? '' : 's'} on the map left out, as always.`));

if (total(fresh) < total(current) * (1 - SHRINK_WARN)) {
  warnings.push(`The map shrank from ${total(current)} to ${total(fresh)} places overall.`);
}
for (const w of warnings) console.log(c.yellow(`\n⚠ ${w}`));
if (warnings.length) console.log(c.yellow('  Check the map before saving: this is more often a slip than a real change.'));

if (DRY_RUN) {
  console.log('\nDry run: data/hubs.kml was not changed.');
  process.exit(0);
}

if (!YES) {
  if (!process.stdin.isTTY) fail('Not saving without confirmation. Run it in a terminal, or pass --yes.');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = (await rl.question(`\nSave these changes to data/hubs.kml? [y/N] `)).trim().toLowerCase();
  rl.close();
  if (answer !== 'y' && answer !== 'yes') {
    console.log('Not saved. data/hubs.kml was not changed.');
    process.exit(0);
  }
}

// Write beside the target, then swap it in, so an interrupted save never leaves half a file.
const tmp = `${KML_FILE}.tmp`;
writeFileSync(tmp, freshText);
renameSync(tmp, KML_FILE);

console.log(c.green('\n✓ Saved data/hubs.kml.'));
console.log('  Next: look it over with `git diff --stat data/hubs.kml`, try the Hub Finder, then commit.');
