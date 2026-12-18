/* Millennial Labs growth-audit form: POST /api/lead
 *
 * Checks the lead, adds country and consent, then hands it to the lead sheet (a Google Apps Script
 * web app: integrations/google-apps-script.gs). Accepts JSON from the page, or a plain form post
 * when JavaScript is off.
 *
 * Environment variables (Vercel → Project → Settings → Environment Variables):
 *   LEAD_WEBHOOK_URL     the Apps Script web app URL (ends in /exec)            required
 *   LEAD_WEBHOOK_SECRET  the same secret that is set at the top of the script    required
 *   LEAD_DRY_RUN=1       accept and log leads without forwarding (testing only)  optional
 */
const SCHEMA = require('./_schema.json');

const EEA = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH'.split(' '));
const BANDS = new Map();
for (const b of SCHEMA.budgetBands) for (const c of ['INR', 'USD', 'AED']) BANDS.set(b[c], b);
const HELP = new Set(SCHEMA.fields.find(f => f.type === 'multi').options);
const DIAL = { INR: '91', AED: '971', USD: '1' };
const HITS = new Map();

const str = (v, max = 300) => (Array.isArray(v) ? v.join(', ') : v == null ? '' : String(v)).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
const EMAIL_RE = /^[^\s@<>()[\],;:"]+@[^\s@<>()[\],;:"]+\.[a-z]{2,}$/i;

function normalisePhone(raw, currency) {
  let s = String(raw || '').trim();
  if (s.startsWith('00')) s = '+' + s.slice(2);
  const digits = s.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return null;
  if (s.startsWith('+')) return '+' + digits;
  const cc = DIAL[currency] || '91';
  if (cc === '91' && digits.length === 12 && digits.startsWith('91')) return '+' + digits;
  if (cc === '91' && digits.length === 11 && digits.startsWith('0')) return '+91' + digits.slice(1);
  if (cc === '971' && digits.startsWith('0')) return '+971' + digits.slice(1);
  if (cc === '1' && digits.length === 11 && digits.startsWith('1')) return '+' + digits;
  return '+' + cc + digits;
}

function istNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

function validate(fields, currency) {
  const errors = {}, clean = {};
  for (const f of SCHEMA.fields) {
    const v = str(fields[f.name], f.max || 300);
    if (f.type === 'band') {
      const band = BANDS.get(v);
      if (!band) { errors[f.name] = f.error; continue; }
      clean[f.name] = v; clean['Monthly ad budget (INR band)'] = band.INR; clean._band = band.id;
      continue;
    }
    if (f.type === 'multi') {
      const picked = (Array.isArray(fields[f.name]) ? fields[f.name] : v.split(',')).map(x => str(x, 40)).filter(x => HELP.has(x));
      clean[f.name] = [...new Set(picked)].join(', ');
      continue;
    }
    if (!v) { if (f.required) errors[f.name] = f.error; else clean[f.name] = ''; continue; }
    if (f.min && v.length < f.min) { errors[f.name] = f.error; continue; }
    if (f.type === 'email' && !EMAIL_RE.test(v)) { errors[f.name] = f.error; continue; }
    if (f.type === 'tel') { const p = normalisePhone(v, currency); if (!p) { errors[f.name] = f.error; continue; } clean[f.name] = p; continue; }
    clean[f.name] = f.type === 'email' ? v.toLowerCase() : v;
  }
  return { errors, clean };
}

function limited(ip) {
  const now = Date.now(), win = 10 * 60 * 1000, list = (HITS.get(ip) || []).filter(t => now - t < win);
  list.push(now); HITS.set(ip, list);
  if (HITS.size > 5000) HITS.clear();
  return list.length > 8;
}

async function forward(lead) {
  const url = process.env.LEAD_WEBHOOK_URL;
  if (process.env.LEAD_DRY_RUN === '1') { console.log('[lead:dry-run]', JSON.stringify(lead)); return { ok: true }; }
  if (!url) return { ok: false, reason: 'not_configured' };
  const payload = JSON.stringify({ secret: process.env.LEAD_WEBHOOK_SECRET || '', columns: SCHEMA.sheetColumns, lead });
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 9000);
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, redirect: 'follow', signal: ctl.signal });
      const text = await r.text(); let data = null; try { data = JSON.parse(text); } catch (e) {}
      if (r.ok && data && data.ok) return { ok: true };
      console.error('[lead] sheet refused', r.status, text.slice(0, 300));
      return { ok: false, reason: (data && data.error) || 'sheet_error' };
    } catch (e) {
      console.error('[lead] sheet unreachable', attempt, e && e.message);
    } finally { clearTimeout(timer); }
  }
  return { ok: false, reason: 'sheet_unreachable' };
}

function reply(req, res, status, body) {
  const wantsHtml = !/json/.test(req.headers['content-type'] || '') && /text\/html/.test(req.headers.accept || '');
  if (wantsHtml) {
    if (body.ok) { res.statusCode = 303; res.setHeader('Location', '/thank-you?sent=1'); return res.end(); }
    res.statusCode = status; res.setHeader('Content-Type', 'text/html; charset=utf-8');
    const msgs = Object.values(body.errors || {}).map(m => `<li>${m.replace(/</g, '&lt;')}</li>`).join('');
    return res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Check the form</title>
<body style="font:17px/1.5 system-ui;background:#000;color:#fff;padding:40px 20px;max-width:560px;margin:auto">
<h1 style="font-size:28px">Almost there.</h1><p>${msgs ? 'A few answers need another look:' : 'We could not save the form just now.'}</p><ul>${msgs}</ul>
<p><a style="color:#FFD43B" href="/#start">Go back to the form</a>, or email <a style="color:#FFD43B" href="mailto:kevin@millenniallabs.in">kevin@millenniallabs.in</a>.</p></body>`);
  }
  res.statusCode = status; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
  return res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return reply(req, res, 405, { ok: false, error: 'method_not_allowed' }); }

  let body = req.body;
  if (typeof body === 'string') { try { body = /json/.test(req.headers['content-type'] || '') ? JSON.parse(body) : Object.fromEntries(new URLSearchParams(body)); } catch (e) { body = null; } }
  if (!body || typeof body !== 'object') return reply(req, res, 400, { ok: false, error: 'bad_request' });
  if (JSON.stringify(body).length > 20000) return reply(req, res, 413, { ok: false, error: 'too_large' });

  const fields = body.fields && typeof body.fields === 'object' ? body.fields : body;
  const meta = body.meta && typeof body.meta === 'object' ? body.meta : { started_at: body.started_at };
  const attr = body.attribution && typeof body.attribution === 'object' ? body.attribution : {};
  const currency = ['INR', 'USD', 'AED'].includes(meta.currency) ? meta.currency : 'INR';
  const id = /^(ml|yld)_[a-z0-9]{8,24}$/.test(meta.lead_id || '') ? meta.lead_id : 'ml_' + Math.random().toString(36).slice(2, 14);

  // bots: a filled hidden field, or a form sent faster than a person can type
  const started = Number(meta.started_at) || 0;
  const tooFast = started > 0 && Date.now() - started < 1500;
  if (str(body.company_fax || fields.company_fax)) return reply(req, res, 200, { ok: true, id });
  if (tooFast) return reply(req, res, 200, { ok: true, id });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (limited(ip)) return reply(req, res, 429, { ok: false, error: 'too_many' });

  const { errors, clean } = validate(fields, currency);
  if (Object.keys(errors).length) return reply(req, res, 422, { ok: false, error: 'invalid', errors });

  const country = str(req.headers['x-vercel-ip-country'], 4).toUpperCase();
  const lead = {
    'Submitted at (IST)': istNow(),
    'Lead ID': id,
    ...Object.fromEntries(Object.entries(clean).filter(([k]) => !k.startsWith('_'))),
    'Problem picked on the site': str(fields['Problem picked on the site'], 160),
    'Country': country,
    // No consent banner on this site, so EEA/UK/CH visitors are treated as not consenting to ad data use.
    'Ad data consent': EEA.has(country) ? 'denied' : 'granted',
  };
  for (const k of SCHEMA.attribution) lead[k] = str(attr[k], 400);
  lead['Submitted from'] = str(meta.page, 400);
  lead['User agent'] = str(req.headers['user-agent'], 300);

  const sent = await forward(lead);
  if (!sent.ok) return reply(req, res, sent.reason === 'not_configured' ? 503 : 502, { ok: false, error: sent.reason });
  return reply(req, res, 200, { ok: true, id, band: clean._band });
};
