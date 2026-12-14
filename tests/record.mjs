import { chromium } from 'playwright';
const dir = '/private/tmp/claude-501/s/188089504313/scratchpad/vid';
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir, size: { width: 1280, height: 720 } } });
const p = await c.newPage();
await p.goto('http://localhost:4321/', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(4500);
for (let i = 0; i <= 90; i++) { await p.mouse.move(560 + Math.sin(i / 9) * 260, 330 + Math.sin(i / 6) * 50); await p.waitForTimeout(45); }
const total = await p.evaluate(() => document.querySelector('#work').offsetTop + innerHeight * 0.8);
for (let y = 0; y < total; y += 22) { await p.mouse.wheel(0, 22); await p.waitForTimeout(16); }
await p.waitForTimeout(1200);
for (let i = 0; i <= 25; i++) { await p.mouse.move(300 + i * 12, 420 + i * 4); await p.waitForTimeout(40); }
await p.waitForTimeout(800);
await p.click('a.tile--2');
await p.waitForTimeout(2500);
for (let y = 0; y < 1500; y += 25) { await p.mouse.wheel(0, 25); await p.waitForTimeout(16); }
await p.waitForTimeout(2500);
await p.click('[data-mode=wire]'); await p.waitForTimeout(1500);
await p.click('[data-mode=clay]'); await p.waitForTimeout(1500);
await p.click('[data-mode=final]'); await p.waitForTimeout(1500);
await c.close(); await b.close();
