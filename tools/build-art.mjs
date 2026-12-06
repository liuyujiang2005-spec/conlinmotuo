// tools/build-art.mjs — 把 prototype/art/svg/*.svg 打包成 prototype/art/parts.js（原型直接用，不用起服务器）。
// 加 --png 还会用本机 Chrome 把每个零件渲染成 PNG 到 assets/resources/art/（Cocos 用，4 倍分辨率）。
// 用法: npm run build:art   /   npm run build:art -- --png（同时更新网页 WebP）   /   npm run build:art -- --webp
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import './build-gallery.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Keep the title as a progressive JPEG so it begins painting while the road assets download.
// The two small palette PNGs are streamed directly and share the same preload list.
const openingPaint = {
    'vista-jungle.jpg': 0.86, 'trail-earth.jpg': 0.85,
    'chaser-granite.png': 0.94, 'ob-log.png': null, 'ob-rock-small.png': null,
};
const hostedImage = file => {
    const asset = { image: '../assets/resources/art/' + file };
    if (openingPaint[file]) asset.webp = 'art/ride/' + path.parse(file).name + '.webp';
    return asset;
};
const preloads = Object.keys(openingPaint).map(hostedImage);

// A readable, tappable title precedes the simulation download on a slow connection.
const languages = await build({ entryPoints: [path.join(root, 'assets/scripts/i18n.ts')], bundle: true, write: false, format: 'esm' });
const { LANGS } = await import('data:text/javascript;base64,' + Buffer.from(languages.outputFiles[0].contents).toString('base64'));
const titleKeys = ['proto.pageTitle', 'game.title', 'language.label', 'language.th', 'language.en', 'menu.location', 'menu.ride', 'menu.garage',
    'menu.keys', 'menu.controls', 'menu.preparing'];
const titleCopy = Object.fromEntries(Object.entries(LANGS).map(([lang, table]) =>
    [lang, Object.fromEntries(titleKeys.map(key => [key, table[key]]))]));
const trailheadPack = { copy: titleCopy, preloads };
await build({
    stdin: {
        contents: `import { readLanguage, saveLanguage } from './assets/scripts/i18n';
            window.JMTrailhead = { ...${JSON.stringify(trailheadPack)}, readLanguage, saveLanguage };
            window.dispatchEvent(new Event('trailhead-copy'));`,
        resolveDir: root,
    },
    bundle: true, minify: true, target: 'es2019',
    outfile: path.join(root, 'prototype/art/trailhead.js'),
    banner: { js: '/* Generated from assets/scripts/lang and the shared locale resolver. */' },
});
const dir = path.join(root, 'prototype/art/svg');
const parts = {};
for (const f of readdirSync(dir).filter((f) => f.endsWith('.svg')).sort()) {
    const src = readFileSync(path.join(dir, f), 'utf8').replace(/<\?xml[^>]*>\s*/, '').trim();
    const m = src.match(/viewBox\s*=\s*"([^"]+)"/);
    if (!m) { console.warn('跳过（没有 viewBox）:', f); continue; }
    const vb = m[1].trim().split(/[\s,]+/).map(Number);
    parts[f.replace(/\.svg$/, '')] = { vb, svg: src };
}
// Ship the same compressed paintings to the offline prototype and to Creator.
const textures = path.join(root, 'assets/resources/art');
const paintings = [
    ...readdirSync(textures).filter(f => /^vista-.*\.jpg$/.test(f)).sort().map(file => [file, [0, 0, 1728, 576]]),
    ['trailhead.jpg', [0, 0, 1600, 900]],
    ['chaser-granite.png', [-56, -56, 112, 112]],
    ['trail-earth.jpg', [0, 0, 1056, 528]],
    ['trail-seam.png', [-380, -88.5, 760, 177]],
];
// These painted PNGs are source artwork. They replace the corresponding
// vector part in both runtimes while keeping each collision sprite's pivot.
const paintedParts = {
    'forest-fig': [-120, -120, 240, 120],
    'bamboo-walk': [-120, -146, 240, 146],
    'field-granary': [-120, -100, 240, 100],
    'river-skiff': [-120, -100, 240, 100],
    'bg-ravine-bank': [0, 0, 150, 100],
    'bg-tree-a': [-52, -194, 119, 197],
    'bg-tree-b': [-51, -204, 103, 206],
    'bg-bamboo': [-50, -234, 141, 238],
    'bg-banyan': [-86, -149, 192, 153],
    'bg-palm': [-32, -185, 134, 189],
    'bg-hut': [-46, -92, 96, 96],
    'bg-rice': [-45, -43, 90, 45],
    'bg-ruin-wall': [-43, -32, 86, 34.4],
    'bg-ruin-pillar': [-34, -123, 68, 127],
    'bg-bush': [-31, -39, 66, 41],
    'bg-reeds': [-27, -57, 67, 59],
    'ob-rock-small': parts['ob-rock-small'].vb,
    'ob-rock-big': parts['ob-rock-big'].vb,
    'ob-log': parts['ob-log'].vb,
    'ob-block': parts['ob-block'].vb,
    'ob-pillar': parts['ob-pillar'].vb,
    'ob-vine-canopy': parts['ob-vine-canopy'].vb,
    'ob-vine': [-9.51, 0, 17.32, 66],
};
const paintedScale = new Map();
for (const [name, vb] of Object.entries(paintedParts)) {
    paintings.push([name + '.png', vb]);
}
for (const [file, vb] of paintings) {
    const ext = path.extname(file);
    const mime = ext === '.jpg' ? 'image/jpeg' : 'image/png';
    const bytes = readFileSync(path.join(textures, file));
    const name = path.basename(file, ext);
    if (Object.hasOwn(paintedParts, name)) paintedScale.set(name, bytes.readUInt32BE(16) / vb[2]);
    parts[name] = { vb, image: 'data:' + mime + ';base64,' + bytes.toString('base64') };
}
const banner = '/* 自动生成：npm run build:art（源图在 prototype/art/svg/ 和 assets/resources/art/） */\n';
writeFileSync(path.join(root, 'prototype/art/parts.js'), banner + 'window.ART_PARTS = ' + JSON.stringify(parts) + ';\n');
// Hosted play can stream the large paintings independently. The full embedded
// pack still travels with the prototype for file:// and standalone copies.
const remoteParts = { ...parts };
for (const [file, vb] of paintings) {
    const name = path.parse(file).name;
    remoteParts[name] = { vb, ...hostedImage(file) };
}
writeFileSync(path.join(root, 'prototype/art/index.js'), banner + 'window.ART_PARTS = ' + JSON.stringify(remoteParts) + ';\n');
console.log('parts.js:', Object.keys(parts).length, '个零件');

const renderPng = process.argv.includes('--png');
if (renderPng || process.argv.includes('--webp')) {
    const { chromium } = await import('playwright-core');
    const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
    try {
        const p = await b.newPage();
        const webDir = path.join(root, 'prototype/art/ride');
        mkdirSync(webDir, { recursive: true });
        for (const [file, quality] of Object.entries(openingPaint)) {
            if (!quality) continue;
            const name = path.parse(file).name;
            const url = await p.evaluate(async ({ source, quality }) => {
                const image = new Image(); image.src = source; await image.decode();
                const canvas = document.createElement('canvas');
                canvas.width = image.width; canvas.height = image.height;
                canvas.getContext('2d').drawImage(image, 0, 0);
                return canvas.toDataURL('image/webp', quality);
            }, { source: parts[name].image, quality });
            if (!url.startsWith('data:image/webp;base64,')) throw new Error('WebP encoder unavailable');
            writeFileSync(path.join(webDir, name + '.webp'), Buffer.from(url.split(',')[1], 'base64'));
        }
        if (renderPng) {
            const out = path.join(root, 'assets/resources/art');
            mkdirSync(out, { recursive: true });
            const RES = 4;
            const meta = {};
            for (const [name, { vb, svg, image }] of Object.entries(parts)) {
                if (image) { meta[name] = { vb, res: paintedScale.get(name) ?? 1 }; continue; }
                const w = Math.ceil(vb[2] * RES), h = Math.ceil(vb[3] * RES);
                const data = await p.evaluate(async ({ svg, w, h }) => {
                    const img = new Image();
                    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
                    await img.decode();
                    const c = document.createElement('canvas'); c.width = w; c.height = h;
                    c.getContext('2d').drawImage(img, 0, 0, w, h);
                    return c.toDataURL('image/png');
                }, { svg, w, h });
                writeFileSync(path.join(out, name + '.png'), Buffer.from(data.split(',')[1], 'base64'));
                meta[name] = { vb, res: RES };
            }
            writeFileSync(path.join(root, 'assets/scripts/artParts.ts'), '// 自动生成，别手改：npm run build:art -- --png\n// 每个零件的 viewBox（零件坐标 = 游戏像素，(0,0) = 枢轴点）和 PNG 分辨率倍数。\nexport const ART_PARTS: Record<string, { vb: number[]; res: number }> = ' + JSON.stringify(meta, null, 1) + ';\n');
            console.log('Cocos textures:', Object.keys(meta).length, '→', out);
        }
    } finally {
        await b.close();
    }
}
