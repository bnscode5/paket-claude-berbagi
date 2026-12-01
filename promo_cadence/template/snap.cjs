/* Key-frame snapshots for visual verification — my own code. */
const puppeteer = require('/home/hatch/workspace/tools/mermaid/node_modules/puppeteer');
const path = require('path');
const BASE = '/home/hatch/workspace/video/promo-produkanda-v2';
const TIMES = process.argv.slice(2).map(Number);

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/home/hatch/workspace/video/tabung-explainer/node_modules/.remotion/chrome-headless-shell/linux64/chrome-headless-shell-linux64/chrome-headless-shell',
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--hide-scrollbars',
           '--force-device-scale-factor=1', '--mute-audio'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 720, height: 1280, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto('file://' + BASE + '/index.html?export=1', { waitUntil: 'networkidle0', timeout: 90000 });
  await page.waitForFunction('window.gsap && window.__seek', { timeout: 30000 });
  await page.waitForFunction('window.__ready === true', { timeout: 30000 }).catch(() => {});
  await new Promise(r => setTimeout(r, 500));
  for (const t of TIMES) {
    await page.evaluate((tt) => window.__seek(tt), t);
    const name = 'snap-' + String(t).replace('.', '_') + '.png';
    await page.screenshot({ path: path.join(BASE, 'work', 'snaps', name) });
    console.log('snapped', t);
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
