import { chromium } from 'playwright';
const out = '/private/tmp/claude-501/s/188089504313/scratchpad/shots';
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const logs = [];
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && logs.push(`${m.type()}: ${m.text()}`));
p.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
await p.goto('http://localhost:4321/', { waitUntil: 'networkidle' });
await p.waitForTimeout(6000);
await p.mouse.move(700, 400, { steps: 5 });
await p.mouse.move(900, 380, { steps: 20 });
await p.waitForTimeout(1200);
await p.screenshot({ path: `${out}/x-1-hero.png` });
const H = await p.evaluate(() => innerHeight);
let i = 2;
for (const f of [1.6, 2.2, 2.6, 3.3, 3.9, 4.5]) {
  await p.evaluate((y) => window.scrollTo(0, y), H * f);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/x-${i++}.png` });
}
console.log(logs.slice(0, 15).join('\n') || 'no errors');
await b.close();
