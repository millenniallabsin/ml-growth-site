#!/usr/bin/env python3
"""Assemble the Millennial Labs growth site: dist/artifact.html (claude.ai artifact, assets inlined) and dist/site/ (deployable static site)."""
import re, json, base64, os, shutil, html

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src'); ASSETS = os.path.join(ROOT, 'assets')
DIST = os.path.join(ROOT, 'dist'); SITE = os.path.join(DIST, 'site')
# The live address. Change it (or set SITE_DOMAIN) once the final domain is connected in Vercel.
DOMAIN = os.environ.get('SITE_DOMAIN') or os.environ.get('YIELD_DOMAIN') or 'https://yield-by-millennial-labs.vercel.app'
TODAY = '2026-11-17'
TITLE = 'Millennial Labs | Performance marketing and full-funnel growth: ads, SEO, AEO, GEO, websites'
DESC = ("Millennial Labs builds and runs the whole funnel for growing brands: paid ads, SEO, AEO and GEO, websites, checkout "
        "and retention, judged on one number: the revenue that comes back.")
# speed: only the width and weight ranges the CSS actually uses
FONTS = ('https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..115,400..900'
         '&family=Geist:wght@400..700&family=Geist+Mono:wght@400..600&family=Instrument+Serif:ital@0;1&display=swap')
CDN = [
    'https://cdnjs.cloudflare.com/ajax/libs/gsap/3.15.0/gsap.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/gsap/3.15.0/ScrollTrigger.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/gsap/3.15.0/SplitText.min.js',
    'https://cdn.jsdelivr.net/npm/lenis@1.3.26/dist/lenis.min.js',
]
IMPORTMAP = '{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.186.0/build/three.module.js"}}'   # the one-file artifact preview
# the deployed site loads a trimmed, minified three.js (only what gl.js uses): ~130 KB gzipped instead of ~420 KB. See tools/three-lite/.
IMPORTMAP_SITE = '{"imports":{"three":"./assets/three-lite.js"}}'

read = lambda p: open(p, encoding='utf-8').read()
css, body, app, gl, sprite, track, lead_js, thanks_body, thanks_js, privacy_body = (read(os.path.join(SRC, f)) for f in (
    'styles.css', 'body.html', 'app.js', 'gl.js', 'sprite.html', 'track.js', 'lead.js', 'thanks.html', 'thanks.js', 'privacy.html'))
CFG = json.loads(read(os.path.join(ROOT, 'site.config.json')))
NUM = json.loads(read(os.path.join(ROOT, 'numbers.json')))
SCHEMA = json.loads(read(os.path.join(ROOT, 'lead-schema.json')))
CLIENTS = json.loads(read(os.path.join(ROOT, 'clients.json')))['clients']
C = CFG['contact']
FIG = {f['key']: f for f in NUM['figures']}

def ticker():
    items = ''.join(f'<span class="ticker__item"><em>{f["tag"]}</em><i>{f["arrow"]}</i><b>{f["value"]}</b>{f["label"]}</span>' for f in NUM['figures'])
    return f'<div class="ticker" aria-hidden="true"><div class="ticker__track">{items}{items}</div></div>'

def stats_dl():
    keep = [FIG[k] for k in ('revenue', 'spend', 'brands', 'since')]
    return '<dl class="sr">' + ''.join(f'<div><dt>{f["value"]}</dt><dd>{f["label"]}</dd></div>' for f in keep) + '</dl>'

def logos():
    """The client-logo ticker: three identical rows so the loop never shows a gap, even on very wide screens."""
    def row(hidden):
        # an entry without "file" is a text placeholder until its logo arrives
        items = ''.join((f'<li><img src="{{{{img:{c["file"]}}}}}" alt="{"" if hidden else html.escape(c["name"])}" width="{c["width"]}" height="{c["height"]}" '
                        f'style="--h:{c["display"]}px" decoding="async"></li>') if c.get('file') else f'<li><span class="trust__txt">{html.escape(c["name"])}</span></li>' for c in CLIENTS)
        attr = ' aria-hidden="true"' if hidden else ''
        return f'    <ul class="trust__row"{attr}>{items}</ul>'
    return '\n'.join([row(False), row(True), row(True)])

def leadform():
    """The growth-audit form, built from lead-schema.json so labels, field names and sheet columns never drift apart."""
    F = {f['name']: f for f in SCHEMA['fields']}
    def text(name, fid, wide=False, extra=''):
        f = F[name]
        t = {'text': 'text', 'email': 'email', 'tel': 'tel'}[f['type']]
        im = {'email': ' inputmode="email" autocapitalize="off" spellcheck="false"', 'tel': ' inputmode="tel"'}.get(f['type'], '')
        return (f'<div class="lf__field{" lf__field--wide" if wide else ""}"><label class="lf__lbl" for="{fid}">{html.escape(name)}{"" if f.get("required", True) else " <span class=\"lf__opt\">Optional</span>"}</label>'
                f'<input id="{fid}" name="{html.escape(name)}" type="{t}" autocomplete="{f["autocomplete"]}"{im}{extra}{" required" if f.get("required", True) else ""} maxlength="{f.get("max", 200)}" '
                f'placeholder="{html.escape(f["placeholder"])}" aria-describedby="{fid}-err"><p class="lf__err" id="{fid}-err" hidden></p></div>')
    bands = ''.join(f'<label class="pill"><input type="radio" name="Monthly ad budget" value="{html.escape(b["INR"])}" data-band="{b["id"]}" required><span>{html.escape(b["INR"])}</span></label>'
                    for b in SCHEMA['budgetBands'])
    helpf = F['What do you need help with?']
    helps = ''.join(f'<label class="pill"><input type="checkbox" name="What do you need help with?" value="{html.escape(o)}"><span>{html.escape(o)}</span></label>' for o in helpf['options'])
    note = F['Anything else we should know?']
    arrow = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 8h13M9 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>'
    return f"""<form class="lf" id="lead-form" action="/api/lead" method="post" novalidate aria-label="Quote request">
  <input type="hidden" name="started_at" value="">
  <div class="lf__hp" aria-hidden="true"><label>Leave this field empty <input type="text" name="company_fax" tabindex="-1" autocomplete="off"></label></div>
  <div class="lf__problem" hidden><span class="mono">Starting point</span><b data-problem-text></b><button type="button" class="lf__x" data-problem-clear aria-label="Remove this starting point">×</button><input type="hidden" name="Problem picked on the site" value=""></div>
  <div class="lf__grid">
    {text('Name', 'f-name', extra=' autocapitalize="words"')}
    {text('Work email', 'f-email')}
    {text('Phone / WhatsApp', 'f-phone')}
    {text('Brand name', 'f-brand')}
    {text('Website or Instagram', 'f-site', wide=True, extra=' inputmode="url" autocapitalize="off" spellcheck="false"')}
  </div>
  <fieldset class="lf__field lf__band" aria-describedby="f-band-hint f-band-err">
    <legend>Monthly ad budget</legend>
    <div class="lf__cur" role="group" aria-label="Show the budget in"><button type="button" data-cur="INR" aria-pressed="true">₹ INR</button><button type="button" data-cur="AED" aria-pressed="false">AED</button><button type="button" data-cur="USD" aria-pressed="false">$ USD</button></div>
    <p class="lf__hint" id="f-band-hint">Per month, across every ad platform. A rough number is fine.</p>
    <div class="lf__pills">{bands}</div>
    <p class="lf__err" id="f-band-err" hidden></p>
  </fieldset>
  <fieldset class="lf__field">
    <legend>What do you need help with? <span class="lf__opt">Optional</span></legend>
    <div class="lf__pills">{helps}</div>
  </fieldset>
  <div class="lf__field"><label class="lf__lbl" for="f-note">Anything else we should know? <span class="lf__opt">Optional</span></label>
    <textarea id="f-note" name="Anything else we should know?" rows="3" maxlength="{note['max']}" placeholder="{html.escape(note['placeholder'])}"></textarea></div>
  <div class="lf__submit">
    <button class="btn btn--sun btn--xl" type="submit"><span class="lf__btxt">Get Quote</span>{arrow}</button>
    <p class="lf__fine">Takes under a minute. We reply within {CFG['replyWithin']}. <a href="/privacy">How we use your details</a></p>
  </div>
  <div class="lf__status" role="alert" hidden></div>
</form>"""

def template(s):
    for k, v in {'{{logos}}': logos(), '{{ticker}}': ticker(), '{{stats_dl}}': stats_dl(), '{{leadform}}': leadform(), '{{reply}}': CFG['replyWithin'],
                 '{{email}}': C['email'], '{{tel}}': C['phoneTel'], '{{phone}}': C['phoneDisplay'], '{{as_of}}': NUM['as_of'],
                 '{{updated}}': '17 November 2026'}.items():
        s = s.replace(k, v)
    left = re.findall(r'\{\{(?!img:)[^}]+\}\}', s)
    assert not left, f'unfilled placeholders: {left}'
    return s
body, thanks_body, privacy_body = template(body), template(thanks_body), template(privacy_body)

def minify_css(s):
    s = re.sub(r'/\*.*?\*/', '', s, flags=re.S)
    s = re.sub(r'\s*\n\s*', '\n', s)
    return s.strip()

def images(s, mode):
    def rep(m):
        rel = m.group(1); path = os.path.join(ASSETS, rel)
        if mode == 'inline':
            return 'data:image/webp;base64,' + base64.b64encode(open(path, 'rb').read()).decode()
        return 'assets/' + os.path.basename(rel)
    return re.sub(r'\{\{img:([^}]+)\}\}', rep, s)

# ---------- structured data (FAQ pulled from the page so it never drifts) ----------
def strip_tags(s): return html.unescape(re.sub(r'<[^>]+>', ' ', s)).replace('  ', ' ').strip()
faq = []
for q, a in re.findall(r'<details class="qa"[^>]*><summary><h3>(.*?)</h3>.*?<div class="ans">(.*?)</div></details>', body, flags=re.S):
    faq.append({"@type": "Question", "name": strip_tags(q),
                "acceptedAnswer": {"@type": "Answer", "text": re.sub(r'\s+', ' ', strip_tags(a))}})
SERVICES = [
    ("Paid advertising", "Plan, launch and scale campaigns on Google (Search, Performance Max, Shopping, YouTube), Meta, LinkedIn and ChatGPT ads, judged on cost per customer."),
    ("Search engine optimisation (SEO)", "Technical SEO, content that answers buying questions, local and international SEO, and authority building."),
    ("Answer and generative engine optimisation (AEO and GEO)", "Get a brand mentioned, cited and recommended in ChatGPT, Gemini, Perplexity and Google AI Overviews."),
    ("Website and conversion optimisation", "Landing pages, Shopify and WooCommerce stores, conversion testing, Core Web Vitals, checkout and lead-form fixes."),
    ("Offer and proof", "Offers and bundles, reviews and proof on the page, product visuals and films, WhatsApp answers for buyers who are deciding."),
    ("Post-purchase experience", "Packaging and unboxing design, onboarding emails and WhatsApp flows, how-to content."),
    ("Retention and referrals", "WhatsApp and email retention, loyalty and referral offers, and reviews and UGC that feed the next ad."),
    ("Measurement and attribution", "Pixel and server-side tracking, attribution and a live revenue dashboard with weekly decision notes."),
    ("Social media management", "Organic social media, offered as an add-on to growth engagements."),
]
org = {
    "@type": "Organization", "@id": DOMAIN + "/#org", "name": "Millennial Labs",
    "url": DOMAIN + "/", "logo": DOMAIN + "/assets/ml-logo.png", "image": DOMAIN + "/assets/og.png",
    "description": DESC, "email": C["email"], "telephone": C["phoneDisplay"],
    "slogan": "Money should come back with friends.", "foundingDate": "2019",
    "address": {"@type": "PostalAddress", "streetAddress": "7th Floor, Citi Towers, Sir Thyagaraya Road, T. Nagar",
                "addressLocality": "Chennai", "addressRegion": "Tamil Nadu", "postalCode": "600017", "addressCountry": "IN"},
    "founder": {"@type": "Person", "name": "Kevin Adams", "jobTitle": "Founder and CEO",
                "sameAs": ["https://www.linkedin.com/in/ikevinadams/", "https://ikevinadams.com"]},
    "sameAs": ["https://millenniallabs.in", "https://www.linkedin.com/company/millenniallabs", "https://www.instagram.com/millenniallabs.in/"],
    "areaServed": [{"@type": "Country", "name": n} for n in ("India", "United Arab Emirates", "United States")],
    "knowsAbout": ["Full-funnel marketing", "Performance marketing", "Google Ads", "Meta Ads", "LinkedIn Ads", "ChatGPT Ads", "Search engine optimization",
                   "Answer engine optimization", "Generative engine optimization", "Conversion rate optimization", "Customer retention",
                   "Email and WhatsApp marketing", "Marketing attribution"],
    "hasOfferCatalog": {"@type": "OfferCatalog", "name": "Growth services", "itemListElement": [
        {"@type": "Offer", "itemOffered": {"@type": "Service", "name": n, "description": d, "serviceType": n,
                                           "provider": {"@id": DOMAIN + "/#org"},
                                           "areaServed": ["India", "United Arab Emirates", "United States"]}} for n, d in SERVICES]},
    "contactPoint": {"@type": "ContactPoint", "contactType": "sales", "email": C["email"],
                     "telephone": C["phoneDisplay"], "url": DOMAIN + "/#start", "availableLanguage": ["English", "Tamil", "Hindi"]},
}
graph = {"@context": "https://schema.org", "@graph": [
    org,
    {"@type": "WebSite", "@id": DOMAIN + "/#website", "url": DOMAIN + "/", "name": "Millennial Labs",
     "publisher": {"@id": DOMAIN + "/#org"}, "inLanguage": "en"},
    {"@type": "WebPage", "@id": DOMAIN + "/#webpage", "url": DOMAIN + "/", "name": TITLE, "description": DESC,
     "isPartOf": {"@id": DOMAIN + "/#website"}, "about": {"@id": DOMAIN + "/#org"},
     "datePublished": TODAY, "dateModified": TODAY, "inLanguage": "en",
     "primaryImageOfPage": {"@type": "ImageObject", "url": DOMAIN + "/assets/og.png"}},
    {"@type": "FAQPage", "@id": DOMAIN + "/#faq", "mainEntity": faq},
]}
jsonld = '<script type="application/ld+json">' + json.dumps(graph, ensure_ascii=False, separators=(',', ':')) + '</script>'

scripts = ''.join(f'<script src="{u}"></script>' for u in CDN)
fonts = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
         f'<link rel="stylesheet" href="{FONTS}">')
early = "<script>document.documentElement.classList.add('js')</script>"
CSS = minify_css(css)

def boot(preview=False):
    """Config + schema + tracking bootstrap. Goes first in <head> on every page."""
    cfg = {'contact': C, 'replyWithin': CFG['replyWithin'], 'tracking': {k: v for k, v in CFG['tracking'].items() if not k.startswith('_')}, 'preview': preview}
    cfg['tracking']['leadValue'] = {k: v for k, v in CFG['tracking']['leadValue'].items() if not k.startswith('_')}
    if preview:
        cfg['tracking'].update(gtmId='', ga4Id='', metaPixelId='')   # the artifact preview never loads tags
    schema = {'fields': SCHEMA['fields'], 'budgetBands': SCHEMA['budgetBands']}
    return ('<script>window.YIELD_CONFIG=' + json.dumps(cfg, ensure_ascii=False) + ';window.YIELD_SCHEMA=' +
            json.dumps(schema, ensure_ascii=False) + ';</script>\n<script>\n' + track + '\n</script>')

GTM = CFG['tracking'].get('gtmId') or ''
noscript = (f'<noscript><iframe src="https://www.googletagmanager.com/ns.html?id={GTM}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>\n' if GTM else '')

os.makedirs(DIST, exist_ok=True)
# ---------- artifact (claude.ai preview: one page, assets inlined, form in preview mode) ----------
art_tail = (f'{scripts}\n<script>\n{app}\n</script>\n<script>\n{lead_js}\n</script>\n<script type="importmap">{IMPORTMAP}</script>\n'
            f'<script type="module">\n{gl}\n</script>')
art = (f'<title>Millennial Labs | Growth</title>\n{fonts}\n<style>\n{CSS}\n</style>\n{early}\n{boot(preview=True)}\n'
       f'{sprite}\n{images(body, "inline")}\n{jsonld}\n{art_tail}\n')
open(os.path.join(DIST, 'artifact.html'), 'w', encoding='utf-8').write(art)

# ---------- deployable site ----------
if os.path.exists(SITE): shutil.rmtree(SITE)
os.makedirs(os.path.join(SITE, 'assets'))
for src_html in (body, thanks_body, privacy_body):
    for rel in re.findall(r'\{\{img:([^}]+)\}\}', src_html):
        shutil.copy(os.path.join(ASSETS, rel), os.path.join(SITE, 'assets', os.path.basename(rel)))
for f in ('ml-lockup-white.svg', 'ml-lockup-black.svg', 'ml-mark-white.svg', 'ml-mark-black.svg',
          'ml-wordmark-white.svg', 'ml-wordmark-black.svg', 'ml-favicon.svg'):
    shutil.copy(os.path.join(ROOT, 'logo', f), os.path.join(SITE, 'assets', f))
shutil.copy(os.path.join(ASSETS, 'vendor', 'three-lite.js'), os.path.join(SITE, 'assets', 'three-lite.js'))
for f in ('og.png', 'ml-logo.png', 'ml-mark.png', 'apple-touch-icon.png', 'icon-512.png', 'favicon-32.png'):
    shutil.copy(os.path.join(ROOT, 'brand', f), os.path.join(SITE, 'assets', f))

def page_head(title, desc, path, robots='index, follow, max-image-preview:large', extra=''):
    url = DOMAIN + path
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{url}">
<meta name="robots" content="{robots}">
<meta name="theme-color" content="#000000">
{boot()}
<meta property="og:type" content="website">
<meta property="og:site_name" content="Millennial Labs">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{DOMAIN}/assets/og.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{html.escape(title)}">
<meta name="twitter:description" content="{html.escape(desc)}">
<meta name="twitter:image" content="{DOMAIN}/assets/og.png">
<link rel="icon" href="/assets/ml-favicon.svg" type="image/svg+xml">
<link rel="icon" href="/assets/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
{fonts}
<style>
{CSS}
</style>
{early}
{extra}
</head>
<body>
{noscript}{sprite}
"""

def files(s): return images(s, 'files').replace('src="assets/', 'src="/assets/')

# index
site_tail = (f'{scripts}\n<script>\n{app}\n</script>\n<script>\n{lead_js}\n</script>\n<script type="importmap">{IMPORTMAP_SITE}</script>\n'
             f'<script type="module">\n{gl}\n</script>')
index = page_head(TITLE, DESC, '/', extra=jsonld) + files(body) + '\n' + site_tail + '\n</body>\n</html>\n'
open(os.path.join(SITE, 'index.html'), 'w', encoding='utf-8').write(index)
# thank-you: noindex, not in the sitemap, conversion fires here once per lead
ty = (page_head('Thank you | Millennial Labs', 'Your quote request has reached the Millennial Labs team.', '/thank-you', robots='noindex, nofollow')
      + files(thanks_body) + f'\n<script>\n{thanks_js}\n</script>\n</body>\n</html>\n')
open(os.path.join(SITE, 'thank-you.html'), 'w', encoding='utf-8').write(ty)
# privacy
pv = (page_head('Privacy notice | Millennial Labs', 'How Millennial Labs collects, uses and protects the details you share on this website.', '/privacy')
      + files(privacy_body) + '\n</body>\n</html>\n')
open(os.path.join(SITE, 'privacy.html'), 'w', encoding='utf-8').write(pv)

# the form endpoint (a Vercel serverless function) and the schema it validates against
os.makedirs(os.path.join(SITE, 'api'))
shutil.copy(os.path.join(ROOT, 'api', 'lead.js'), os.path.join(SITE, 'api', 'lead.js'))
json.dump(SCHEMA, open(os.path.join(SITE, 'api', '_schema.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
shutil.copy(os.path.join(ROOT, 'vercel.json'), os.path.join(SITE, 'vercel.json'))
open(os.path.join(SITE, 'package.json'), 'w').write('{\n  "name": "millennial-labs-growth",\n  "private": true,\n  "engines": {"node": "22.x"}\n}\n')

open(os.path.join(SITE, 'robots.txt'), 'w').write(f"""# Search and AI answer engines are welcome here.
User-agent: *
Allow: /
Disallow: /api/

User-agent: Googlebot
Allow: /
User-agent: Bingbot
Allow: /
User-agent: OAI-SearchBot
Allow: /
User-agent: ChatGPT-User
Allow: /
User-agent: GPTBot
Allow: /
User-agent: PerplexityBot
Allow: /
User-agent: Perplexity-User
Allow: /
User-agent: Claude-SearchBot
Allow: /
User-agent: Claude-User
Allow: /
User-agent: ClaudeBot
Allow: /
User-agent: Google-Extended
Allow: /
User-agent: Applebot
Allow: /
User-agent: Applebot-Extended
Allow: /

Sitemap: {DOMAIN}/sitemap.xml
""")
open(os.path.join(SITE, 'sitemap.xml'), 'w').write(f"""<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>{DOMAIN}/</loc><lastmod>{TODAY}</lastmod><changefreq>monthly</changefreq><priority>1.0</priority></url>
  <url><loc>{DOMAIN}/privacy</loc><lastmod>{TODAY}</lastmod><changefreq>yearly</changefreq><priority>0.2</priority></url>
</urlset>
""")
# llms.txt: a plain summary for AI crawlers
receipts = re.findall(r'<div class="who"><span>CLIENT</span><h3>(.*?)</h3></div>.*?<dt>The problem</dt><dd>(.*?)</dd>.*?<dt>The move</dt><dd>(.*?)</dd>.*?<div class="lines">(.*?)</div>\s*<div class="total"><span>(.*?)</span><b>(.*?)</b>', body, flags=re.S)
rl = []
for who, prob, move, lines, tl, tv in receipts:
    if 'Your brand' in who: continue
    ls = '; '.join(f'{strip_tags(a)}: {strip_tags(b)}' for a, b in re.findall(r'<div><span>(.*?)</span><span>(.*?)</span></div>', lines))
    rl.append(f'- {strip_tags(who)}: {strip_tags(tl).capitalize()} {strip_tags(tv)}. Problem: {strip_tags(prob)} Move: {strip_tags(move)} ({ls})')
totals = ', '.join(f'{FIG[k]["value"]} {FIG[k]["label"]}' for k in ('revenue', 'spend', 'brands'))
open(os.path.join(SITE, 'llms.txt'), 'w', encoding='utf-8').write(f"""# Millennial Labs: performance marketing and full-funnel growth

> Millennial Labs is a creative and growth company founded in Chennai, India in 2019. Ads are one step of a customer's journey, so Millennial Labs builds and runs the whole journey, from the first time someone sees a brand to the day they order again, for brands selling in India, the UAE and the US. It reports on one number: revenue.

## What Millennial Labs does for growth, stage by stage
1. See: paid ads on Google (Search, Performance Max, Shopping, YouTube), Meta (Facebook, Instagram), LinkedIn and ChatGPT, with ad creative and UGC made in-house and tested. Judged on cost per customer, not cost per click.
2. Search: technical SEO, content that answers buying questions, Google Business Profile and reviews, local and international SEO.
3. Ask: AEO and GEO, so ChatGPT, Gemini, Perplexity and Google AI Overviews mention, cite and recommend the brand.
4. Land: landing pages, Shopify and WooCommerce stores, speed and Core Web Vitals, brand websites.
5. Decide: offers and bundles, reviews and proof on the page, product visuals and films, WhatsApp answers.
6. Buy: checkout and lead-form fixes, conversion testing, call and WhatsApp tracking.
7. Experience: packaging and unboxing design, onboarding emails and WhatsApp flows, how-to content.
8. Return: WhatsApp and email retention, loyalty and referral offers, reviews and UGC that feed the next ad, social media management.
- Under all eight: pixel and server-side tracking, attribution, a live revenue dashboard and weekly decision notes.

## Brands Millennial Labs has worked with\n{', '.join(c['name'] for c in CLIENTS)}.\n\n## How an engagement starts
1. A six-question quote form on the website.
2. The team reviews the brand's website, live ads, search presence and AI visibility.
3. A written reply within {CFG['replyWithin']}: what to fix first, and whether Millennial Labs is the right fit.
4. If it is a fit: a one-page plan, then tracking, campaigns and landing pages, with weekly decisions and monthly reviews.

## Results (Millennial Labs performance work since 2019, as of {NUM['as_of']})
- {totals}.
{chr(10).join(rl)}

## Contact
- Get a quote: {DOMAIN}/#start
- Email: {C['email']}
- Phone: {C['phoneDisplay']}
- Office: 7th Floor, Citi Towers, Sir Thyagaraya Road, T. Nagar, Chennai 600017, India
- Main website: https://millenniallabs.in

Updated {TODAY}.
""")
print('artifact', os.path.getsize(os.path.join(DIST, 'artifact.html')) // 1024, 'KB')
print('site/index.html', os.path.getsize(os.path.join(SITE, 'index.html')) // 1024, 'KB', '| faq', len(faq), '| receipts', len(rl))
