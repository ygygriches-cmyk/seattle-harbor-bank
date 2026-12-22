#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dir = path.join(root, 'src', 'i18n', 'locales');
const codes = ['en', 'fr', 'es', 'pt', 'de', 'it', 'nl', 'ar', 'zh', 'ja', 'yo', 'ig', 'ha', 'sw'];

function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
    else out[key] = v;
  }
  return out;
}

const enRaw = JSON.parse(fs.readFileSync(path.join(dir, 'en.json'), 'utf8'));
const enFlat = flatten(enRaw);
const enKeys = Object.keys(enFlat).sort();
if (enKeys.length !== 752) {
  throw new Error(`Expected 752 canonical English keys, got ${enKeys.length}`);
}

const seen = new Set();
for (const code of codes) {
  if (seen.has(code)) throw new Error(`Duplicate locale ${code}`);
  seen.add(code);
  const file = path.join(dir, `${code}.json`);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const flat = flatten(data);
  const keys = Object.keys(flat).sort();
  if (JSON.stringify(keys) !== JSON.stringify(enKeys)) {
    const missing = enKeys.filter((k) => !(k in flat));
    const extra = keys.filter((k) => !(k in enFlat));
    throw new Error(`Locale ${code} key parity failed (missing=${missing.slice(0, 5)}, extra=${extra.slice(0, 5)})`);
  }
  for (const k of keys) {
    if (typeof flat[k] !== 'string' || flat[k].trim().length === 0) {
      throw new Error(`Locale ${code} empty or non-string value at ${k}`);
    }
  }
  const expectedDir = code === 'ar' ? 'rtl' : 'ltr';
  if (data.meta.dir !== expectedDir) throw new Error(`Locale ${code} must have meta.dir=${expectedDir}`);
  if (!data.meta.name || typeof data.meta.name !== 'string') throw new Error(`Locale ${code} missing meta.name`);
  if (data.brand.name !== 'Seattle Harbor Bank') throw new Error(`Locale ${code} changed brand.name`);
  for (const m of Object.keys(enFlat).filter((k) => /\$800,000\.00/.test(enFlat[k]))) {
    if (!flat[m].includes('$800,000.00')) throw new Error(`Locale ${code} ${m} must state exact simulated $800,000.00`);
  }
}

const countries = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'countries.json'), 'utf8'));
if (!Array.isArray(countries) || countries.length !== 249) {
  throw new Error(`Expected 249 selectable countries, got ${countries?.length}`);
}

console.log(`i18n verified: ${codes.length} complete locales × ${enKeys.length} keys, Arabic RTL only, ${countries.length} countries.`);
