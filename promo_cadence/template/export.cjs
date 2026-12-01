/* Frame-by-frame export — my own puppeteer screenshot loop.
   Seeks the GSAP master timeline deterministically via window.__seek(t),
   captures each frame as PNG for ffmpeg. Original code. */
const puppeteer = require('/home/hatch/workspace/tools/mermaid/node_modules/puppeteer');
const fs = require('fs');
const path = require('path');

const BASE = '/home/hatch/workspace/video/promo-produkanda-v2';
const FPS = 30;

(async () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(BASE, 'work', 'timings.json'), 'utf8'));
  const total = cfg.total;
  const nFrames = Math.round(total * FPS);
  console.log('total', total, 'frames', nFrames);

  const browser = await puppeteer.launch({
    executablePath: '/home/hatch/workspace/video/tabung-explainer/node_modules/.remotion/chrome-headless-shell/linux64/chrome-headless-shell-linux64/chrome-headless-shell',
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--hide-scrollbars',
           '--force-device-scale-factor=1', '--mute-audio'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 720, height: 1280, deviceScaleFactor: 1 });
  page.on('console', m => console.log('[page]', m.text()));
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto('file://' + BASE + '/index.html?export=1', { waitUntil: 'networkidle0', timeout: 90000 });
  await page.waitForFunction('window.gsap && window.__seek', { timeout: 30000 });
  await page.waitForFunction('window.__ready === true', { timeout: 30000 }).catch(() => console.log('fonts wait timed out, continuing'));
  await new Promise(r => setTimeout(r, 600));

  const framesDir = path.join(BASE, 'frames');
  for (let f = 0; f < nFrames; f++) {
    const t = f / FPS;
    await page.evaluate((tt) => window.__seek(tt), t);
    await page.screenshot({ path: path.join(framesDir, 'f' + String(f).padStart(5, '0') + '.png') });
    if (f % 90 === 0) console.log('frame', f, '/', nFrames);
  }
  await browser.close();
  console.log('done', nFrames, 'frames');
})().catch(e => { console.error(e); process.exit(1); });
