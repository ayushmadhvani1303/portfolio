import { chromium } from 'playwright';
const out = process.argv[2] || '/private/tmp/claude-501/s/188089504313/scratchpad/shots';
const base = 'http://localhost:4321';
const b = await chromium.launch();
const errors = [];
for (const [name, vp] of [['desk', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await p.goto(base + '/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  const scroll = async () => { await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } scrollTo(0, 0); }); await p.waitForLoadState('networkidle'); };
  await p.screenshot({ path: `${out}/${name}-home-fold.png` });
  await scroll();
  await p.screenshot({ path: `${out}/${name}-home-full.png`, fullPage: true });
  await p.goto(base + '/work/dune', { waitUntil: 'networkidle' });
  await scroll();
  await p.screenshot({ path: `${out}/${name}-dune-full.png`, fullPage: true });
  const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  if (ov) errors.push(`${name}: horizontal overflow on /work/dune`);
  await ctx.close();
}
await b.close();
console.log(errors.length ? errors.join('\n') : 'no console errors');
