// Local stand-in for Vercel: serves dist/site (clean URLs) and runs api/lead.js, plus a mock of the
// Google Apps Script web app (POST /exec -> 302 -> GET JSON, the way Google answers).
const http = require('http'), fs = require('fs'), path = require('path'), qs = require('querystring');
const SITE = path.join(__dirname, '..', 'dist', 'site');
const PORT = +process.env.PORT || 8787, HOOK = +process.env.HOOK_PORT || 8788;
if (!process.env.NO_HOOK) process.env.LEAD_WEBHOOK_URL = process.env.LEAD_WEBHOOK_URL || `http://127.0.0.1:${HOOK}/exec`;
process.env.LEAD_WEBHOOK_SECRET = process.env.LEAD_WEBHOOK_SECRET || 'test-secret';
const handler = require(path.join(SITE, 'api', 'lead.js'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
const received = [];

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/api/lead') {
    let raw = ''; req.on('data', c => raw += c); req.on('end', () => {
      const ct = req.headers['content-type'] || '';
      req.body = /json/.test(ct) ? (() => { try { return JSON.parse(raw); } catch (e) { return raw; } })() : /urlencoded/.test(ct) ? qs.parse(raw) : raw;
      Promise.resolve(handler(req, res)).catch(e => { console.error(e); res.statusCode = 500; res.end('crash'); });
    });
    return;
  }
  if (u.pathname === '/__leads') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(received)); }
  let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
  let f = path.join(SITE, p); if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
  if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(res);
}).listen(PORT, () => console.log('site on', PORT));

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'POST' && u.pathname === '/exec') {
    let raw = ''; req.on('data', c => raw += c); req.on('end', () => {
      let d = {}; try { d = JSON.parse(raw); } catch (e) {}
      const ok = d.secret === process.env.LEAD_WEBHOOK_SECRET;
      if (ok) received.push(d.lead);
      res.statusCode = 302; res.setHeader('Location', `/echo?ok=${ok ? 1 : 0}`); res.end();
    }); return;
  }
  if (u.pathname === '/echo') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(u.searchParams.get('ok') === '1' ? { ok: true } : { ok: false, error: 'unauthorised' })); }
  res.statusCode = 404; res.end();
}).listen(HOOK, () => console.log('mock sheet on', HOOK));
