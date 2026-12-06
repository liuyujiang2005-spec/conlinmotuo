// Keep the illustrated guide's copy out of the playable game's bundle.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
const root = fileURLToPath(new URL('../', import.meta.url));
const shared = 'language.label language.th language.en zone.jungle zone.bamboo zone.terraces zone.temple zone.river'.split(' ');
const { outputFiles } = await build({
    absWorkingDir: root, stdin: {
        contents: `import { en } from './assets/scripts/lang/en'; import { th } from './assets/scripts/lang/th';
            import { enGallery } from './assets/scripts/lang/enGallery'; import { thGallery } from './assets/scripts/lang/thGallery';
            const pick = table => Object.fromEntries(${JSON.stringify(shared)}.map(k=>[k,table[k]]));
            export const copy={en:{...enGallery,...pick(en)}, th:{...thGallery,...pick(th)}};`, resolveDir: root,
    }, bundle: true, write: false, format: 'esm',
});
const { copy } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const keys = Object.keys(copy.th).sort();
if (JSON.stringify(keys) !== JSON.stringify(Object.keys(copy.en).sort()) ||
    keys.some(k => !copy.th[k]?.trim() || !copy.en[k]?.trim())) throw Error('Incomplete gallery translations');
await build({
    absWorkingDir: root, stdin: {
        contents: `export {readLanguage,saveLanguage} from './assets/scripts/i18n';export const copy=${JSON.stringify(copy)}`, resolveDir: root,
    }, bundle: true, format: 'iife', globalName: 'JMGallery', target: 'es2019', minify: true,
    outfile: 'prototype/art/gallery-lang.js', banner: { js: '/* Generated from assets/scripts/lang. */' },
});
// No-script and pre-runtime markup uses real Thai copy from the same tables.
const page = new URL('../prototype/art/sheet.html', import.meta.url);
const escape = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const source = readFileSync(page, 'utf8');
const updated = source.replace(/(data-gallery-text="([^"]+)"[^>]*>)[^<]*(?=<\/)/g, (_, tag, key) => tag + escape(copy.th[key]));
if (updated !== source) writeFileSync(page, updated);
