import { chromium } from 'playwright';
const out = '/private/tmp/claude-501/s/188089504313/scratchpad/shots';
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const logs = [];
p.on('console', (m) => logs.push(`${m.type()}: ${m.text()}`));
p.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
await p.goto('http://localhost:4321/', { waitUntil: 'networkidle' });
const gpu = await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const d = g.getExtension('WEBGL_debug_renderer_info'); return d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'n/a'; });
console.log('GPU', gpu);
await p.waitForTimeout(6000);
await p.mouse.move(900, 300, { steps: 10 });
await p.waitForTimeout(1500);
await p.screenshot({ path: `${out}/gl-1-hero.png` });
const H = await p.evaluate(() => innerHeight);
for (const [i, f] of [[2, 1.0], [3, 2.6], [4, 3.6], [5, 4.6]]) {
  await p.mouse.wheel(0, 0);
  await p.evaluate((y) => window.scrollTo(0, y), H * f);
  await p.waitForTimeout(1800);
  await p.screenshot({ path: `${out}/gl-${i}.png` });
}
await p.evaluate(() => document.querySelector('#work').scrollIntoView());
await p.waitForTimeout(2500);
await p.mouse.move(400, 500, { steps: 10 });
await p.waitForTimeout(800);
await p.screenshot({ path: `${out}/gl-6-work.png` });
console.log(logs.filter((l) => !l.includes('[vite]')).slice(0, 20).join('\n'));
await b.close();
