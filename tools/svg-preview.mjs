// tools/svg-preview.mjs — 把一组 SVG 零件按 viewBox 放大渲染成 PNG，标出原点(枢轴点)，方便画图时检查。
// 用法: node tools/svg-preview.mjs <输出.png> <a.svg> [b.svg ...] [--scale 6]
// 每个零件一格: 画浅灰网格(每 10 单位一条线)、红色十字 = (0,0) 枢轴点、灰框 = viewBox。
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
let scale = 6;
const si = args.indexOf('--scale');
if (si >= 0) { scale = Number(args[si + 1]); args.splice(si, 2); }
const [out, ...files] = args;
if (!out || files.length === 0) { console.error('用法: node tools/svg-preview.mjs out.png a.svg b.svg ...'); process.exit(1); }

const cells = files.map((f) => {
    const src = readFileSync(f, 'utf8');
    const m = src.match(/viewBox\s*=\s*"([^"]+)"/);
    if (!m) throw new Error(`${f}: 没有 viewBox`);
    const [x, y, w, h] = m[1].trim().split(/[\s,]+/).map(Number);
    return { name: path.basename(f), x, y, w, h, data: 'data:image/svg+xml;base64,' + Buffer.from(src).toString('base64') };
});
const html = `<!doctype html><html><body style="margin:0;background:#fff;font:12px sans-serif">
<div id="g" style="display:flex;flex-wrap:wrap;gap:16px;padding:16px"></div>
<script>
const S = ${scale}, cells = ${JSON.stringify(cells)};
const g = document.getElementById('g');
for (const c of cells) {
  const pad = 10, W = (c.w + pad * 2) * S, H = (c.h + pad * 2) * S;
  const wrap = document.createElement('div');
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H + 16;
  wrap.appendChild(cv); g.appendChild(wrap);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#333'; ctx.fillText(c.name + '  viewBox ' + [c.x, c.y, c.w, c.h].join(' '), 2, 12);
  ctx.translate(0, 16);
  const ox = (pad - c.x) * S, oy = (pad - c.y) * S; // 原点在画布上的位置
  ctx.strokeStyle = '#eee';
  for (let x = Math.ceil((c.x - pad) / 10) * 10; x <= c.x + c.w + pad; x += 10) { ctx.beginPath(); ctx.moveTo(ox + x * S, 0); ctx.lineTo(ox + x * S, H); ctx.stroke(); }
  for (let y = Math.ceil((c.y - pad) / 10) * 10; y <= c.y + c.h + pad; y += 10) { ctx.beginPath(); ctx.moveTo(0, oy + y * S); ctx.lineTo(W, oy + y * S); ctx.stroke(); }
  ctx.strokeStyle = '#bbb'; ctx.strokeRect(ox + c.x * S, oy + c.y * S, c.w * S, c.h * S);
  const img = new Image();
  img.onload = () => {
    ctx.drawImage(img, ox + c.x * S, oy + c.y * S, c.w * S, c.h * S);
    ctx.strokeStyle = 'red'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ox - 10, oy); ctx.lineTo(ox + 10, oy); ctx.moveTo(ox, oy - 10); ctx.lineTo(ox, oy + 10); ctx.stroke();
    c.done = true;
  };
  img.onerror = () => { ctx.fillStyle = 'red'; ctx.fillText('加载失败（SVG 语法错？）', 10, 30); c.done = true; };
  img.src = c.data;
}
</script></body></html>`;
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
await p.setContent(html);
await p.waitForFunction(() => window.cells === undefined || true);
await p.waitForTimeout(400);
await p.screenshot({ path: out, fullPage: true });
await b.close();
console.log('ok', out);
