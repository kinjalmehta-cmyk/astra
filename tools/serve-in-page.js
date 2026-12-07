// QA helper: map http://astra.test/* to files on disk inside Playwright (no server
// process), so fonts/preloads behave as they would over HTTP.
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
module.exports = async function mount(ctx, { latency = 0 } = {}) {
  await ctx.route('http://astra.test/**', async (route) => {
    const u = new URL(route.request().url());
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: 'not found' });
    if (latency) await new Promise((r) => setTimeout(r, latency));
    route.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  return 'http://astra.test/';
};
