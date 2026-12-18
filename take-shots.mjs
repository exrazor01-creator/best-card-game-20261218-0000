// Emberfall screenshot capture: loads each ?shot scene from shots.json in
// headless Chrome, waits for the staged scene to settle, saves a JPEG.
// Assumes `node serve.ts --port 8094` is running in this directory.
import { createRequire } from 'node:module';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const require = createRequire('/home/hatch/workspace/makefun/shot-tool/package.json');
const { chromium } = require('playwright');
const here = fileURLToPath(new URL('.', import.meta.url));
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
const browser = await chromium.launch({
  executablePath: '/home/hatch/workspace/makefun/shot-tool/chrome-linux64/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
for (const shot of shots) {
  await page.goto(`http://localhost:8094/index.html${shot.query}`, { waitUntil: 'load', timeout: 20000 });
  await page.waitForFunction('window.__shotReady === true', null, { timeout: 15000 });
  await page.waitForTimeout(650);
  const path = join(here, 'screenshots', shot.name);
  await page.screenshot({ path, type: 'jpeg', quality: 86 });
  console.log(shot.name, statSync(path).size, 'bytes');
}
console.log('console errors:', errors.length, errors.join(' | '));
await browser.close();
process.exitCode = errors.length ? 1 : 0;
