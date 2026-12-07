// Screenshot the page at given timeline seconds (?t=) and report console errors.
// Usage: node tools/shot.js [--w 1920] [--full] [--dpr 1] [--out dir] t1 t2 ...
// Loads index.html straight from disk (file://), no server needed.
const { chromium } = require('playwright');
const args = process.argv.slice(2);
let w = 1920, full = false, out = process.env.SHOT_DIR || '.', dpr = 1;
const ts = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--w') w = +args[++i];
  else if (args[i] === '--full') full = true;
  else if (args[i] === '--out') out = args[++i];
  else if (args[i] === '--dpr') dpr = +args[++i];
  else ts.push(args[i]);
}
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }); // file:// fonts (QA only)
  const p = await b.newPage({ viewport: { width: w, height: Math.round(Math.max(w * 0.6, 700)) }, deviceScaleFactor: dpr });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('requestfailed', (r) => errs.push('requestfailed: ' + r.url()));
  p.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  for (const t of ts) {
    await p.goto(`file://${require('path').resolve(__dirname, '..', 'index.html')}?t=${t}`, { waitUntil: 'load' });
    await p.waitForTimeout(400);
    const f = `${out}/s_${w}_${t}.png`;
    await p.screenshot({ path: f, fullPage: full });
    console.log('wrote', f);
  }
  console.log(errs.length ? errs.join('\n') : 'no console errors');
  await b.close();
})();
