import asyncio, os, sys, json
os.makedirs('/tmp/claude-0', exist_ok=True)
from playwright.async_api import async_playwright
BASE = 'https://yield.test'
import urllib.request
_op = urllib.request.build_opener(urllib.request.ProxyHandler({}))
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
_op = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
async def forward(route):
    req = route.request
    url = 'http://127.0.0.1:8787' + req.url.split('yield.test', 1)[1]
    hdr = {k: v for k, v in req.headers.items() if k.lower() in ('content-type', 'accept', 'user-agent')}
    hdr['x-vercel-ip-country'] = 'IN'
    r = urllib.request.Request(url, data=req.post_data_buffer, headers=hdr, method=req.method)
    try:
        resp = _op.open(r, timeout=20); status, headers, body = resp.status, dict(resp.headers), resp.read()
    except urllib.error.HTTPError as e:
        status, headers, body = e.code, dict(e.headers), e.read()
    await route.fulfill(status=status, headers=headers, body=body)
async def run(p, w, h, mobile, tag):
    proxy = os.environ.get('HTTPS_PROXY')
    b = await p.chromium.launch(args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'],
                                proxy={'server': proxy} if proxy else None)
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mobile, has_touch=mobile, ignore_https_errors=True,
                              timezone_id='Asia/Kolkata', device_scale_factor=1)
    pg = await ctx.new_page()
    await pg.route('https://yield.test/**', forward)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('console:' + m.text) if m.type == 'error' else None)
    await pg.goto(BASE + '/?utm_source=google&utm_medium=cpc&utm_campaign=test&gclid=CjTEST123', wait_until='networkidle')
    await pg.wait_for_timeout(1500)
    out = {}
    out['h1_count'] = await pg.evaluate("document.querySelectorAll('h1').length")
    out['calendly'] = await pg.evaluate("document.body.innerHTML.includes('calendly')")
    out['tel_links'] = await pg.evaluate("[...document.querySelectorAll('a[href^=\"tel:\"]')].map(a => [a.getAttribute('href'), a.textContent.trim()])")
    # pick a problem on the wall, then use its CTA
    await pg.click('#pb3-tab'); await pg.wait_for_timeout(300)
    await pg.click('.pboard__cta'); await pg.wait_for_timeout(2200)
    out['problem_prefill'] = await pg.evaluate("document.querySelector('input[name=\"Problem picked on the site\"]').value")
    out['help_prechecked'] = await pg.evaluate("[...document.querySelectorAll('input[name=\"What do you need help with?\"]:checked')].map(c=>c.value)")
    await pg.screenshot(path=f'/tmp/claude-0/e2e_{tag}_form_top.png')
    # submit empty -> errors
    await pg.evaluate("document.querySelector('#lead-form').scrollIntoView({block:'start'})"); await pg.wait_for_timeout(600)
    await pg.click('#lead-form button[type=submit]'); await pg.wait_for_timeout(700)
    out['errors_shown'] = await pg.evaluate("[...document.querySelectorAll('.lf__err:not([hidden])')].length")
    out['focused'] = await pg.evaluate("document.activeElement && document.activeElement.name")
    await pg.screenshot(path=f'/tmp/claude-0/e2e_{tag}_errors.png', full_page=False)
    # fill
    await pg.fill('#f-name', 'Priya Raman'); await pg.fill('#f-email', 'priya@acme.in'); await pg.fill('#f-phone', '98765 43210')
    await pg.fill('#f-brand', 'Acme Skincare'); await pg.fill('#f-site', 'acmeskin.in')
    await pg.click('label.pill:has(input[data-band="b3"])')
    await pg.fill('#f-note', 'Launching in Dubai next quarter.')
    out['errors_after_fill'] = await pg.evaluate("[...document.querySelectorAll('.lf__err:not([hidden])')].map(e=>e.id)")
    await pg.wait_for_timeout(1600)
    await pg.screenshot(path=f'/tmp/claude-0/e2e_{tag}_filled.png')
    async with pg.expect_navigation(url='**/thank-you', timeout=15000):
        await pg.click('#lead-form button[type=submit]')
    await pg.wait_for_timeout(1200)
    out['ty_title'] = await pg.evaluate("document.querySelector('h1').textContent")
    out['ty_robots'] = await pg.evaluate("document.querySelector('meta[name=robots]').content")
    dl = await pg.evaluate("window.dataLayer.filter(e => e.event === 'generate_lead').map(e => ({id:e.lead_id, band:e.budget_band, ud: !!e.user_data}))")
    out['generate_lead_events'] = dl
    await pg.screenshot(path=f'/tmp/claude-0/e2e_{tag}_thanks.png')
    await pg.reload(); await pg.wait_for_timeout(800)
    out['after_reload_events'] = await pg.evaluate("window.dataLayer.filter(e => e.event === 'generate_lead').length")
    out['errors'] = [e for e in errs if 'favicon' not in e]
    await b.close()
    return out

async def main():
    async with async_playwright() as p:
        for w, h, m, tag in [(1440, 900, False, 'desk'), (390, 844, True, 'phone')]:
            r = await run(p, w, h, m, tag)
            print(tag, json.dumps(r, ensure_ascii=False, indent=1))
if __name__ == "__main__": asyncio.run(main())
