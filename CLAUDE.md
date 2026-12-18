# Brief for Claude: the Millennial Labs growth website

Read this whole file before you touch anything. It tells you what this project is, how it's built, the rules the founder has set over five rounds of feedback, and how to hand work back.

## What this is

- **The site:** a single long scrolling landing page that sells Millennial Labs' premium performance marketing service (full-funnel growth: paid ads, SEO, AEO and GEO, websites and conversion, post-purchase, retention, all measured on revenue). It ends in a six-question quote form.
- **The company:** Millennial Labs is a creative and growth agency in Chennai, India, founded at the end of 2019 by Kevin Adams (Founder and CEO). It works with brands in India, the UAE and the US.
- **Who you're helping:** the Millennial Labs team, carrying the site forward for Kevin. Treat Kevin's rules below as the brief.
- **Current version:** v5, 17 November 2026. Built, tested on desktop and phone, not yet deployed. See CHANGELOG.md for the history.
- **History you need to know:** the site was first built as "Yield by Millennial Labs", a separate growth sub-brand. On 17 Nov 2026 Kevin dropped the Yield name: it's now simply Millennial Labs. Never bring "Yield" back into anything a visitor sees. A few internal names still say yield (the Vercel project `yield-by-millennial-labs`, the live address, JavaScript variables like `YIELD_CONFIG`, storage keys like `yld_attr`, the event value `form: growth_audit`). Leave those alone unless asked: renaming them breaks the deploy link, saved attribution or GTM triggers.

## Folder map

| Path | What it is |
| --- | --- |
| `1-site-source/` | The editable project. Work here. |
| `1-site-source/src/body.html` | Every word and section on the page |
| `1-site-source/src/styles.css` | All styling. Design tokens are CSS variables at the top. |
| `1-site-source/src/app.js` | Scroll choreography (GSAP, ScrollTrigger, SplitText, Lenis) |
| `1-site-source/src/gl.js` | The WebGL money layer (three.js) |
| `1-site-source/src/lead.js`, `src/track.js` | The quote form in the browser; tracking bootstrap |
| `1-site-source/src/thanks.html`, `thanks.js`, `privacy.html` | Thank-you and privacy pages |
| `1-site-source/src/sprite.html` | Inline SVG symbols `#ml-lockup` and `#ml-mark` (the logo) |
| `1-site-source/numbers.json` | Headline numbers, each with definition, source and sign-off status |
| `1-site-source/site.config.json` | Phone, email, reply promise, tracking IDs |
| `1-site-source/lead-schema.json` | Form fields and budget bands; labels are also the lead sheet's column names |
| `1-site-source/clients.json` | Client logo ticker |
| `1-site-source/build.py` | Assembles everything. Title, description, domain, JSON-LD, llms.txt, robots, sitemap live here. |
| `1-site-source/api/lead.js` | Vercel serverless function: validates each lead, forwards it to a Google Apps Script web app |
| `1-site-source/tools/dev-server.js` | Local stand-in for Vercel, with a fake lead sheet |
| `1-site-source/shots.py`, `e2e.py` | Section screenshots and an end-to-end form test (Playwright) |
| `1-site-source/logo/`, `brand/make.py` | Logo vectors; script that redraws favicon, icons and share image |
| `2-ready-to-deploy/` | The last built site, linked to Vercel by its hidden `.vercel` folder |
| `3-brand-kit/` | Logo SVGs and PNGs, plus the original ML logo files in `originals/` |
| `4-images/` | Copies of every image on the page, sorted by use (for designers) |
| `5-guides/` | Not in this public repo. HANDOVER.md, SETUP-LEAD-FORM.md, TRACKING.md and the Apps Script are in the project files under `site-internal-docs/`. |
| `TEAM-HANDOVER.md` | The human handover: section map, how-tos, open items |
| `CHANGELOG.md` | What changed in each version. Add to it. |

## How to start a session

1. Unzip, then `cd 1-site-source`.
2. `python3 build.py`. It prints the artifact size and `site/index.html ... | faq 13 | receipts 9`. Output goes to `dist/site/` (deployable) and `dist/artifact.html` (one file, all images inlined, form in preview mode).
3. Look at the page before changing it. Best: `node tools/dev-server.js` in the background, then `python3 shots.py d tag` (desktop 1440 x 900) and `python3 shots.py m tag` (phone 390 x 844). Screenshots land in `/tmp/claude-0/`. Pass a comma list of indices as a third argument to shoot only some sections; the index list is at the top of `shots.py`.
   - Playwright: `pip install playwright` then `playwright install chromium` if missing. WebGL needs the swiftshader flags already in the scripts.
   - The page loads GSAP, Lenis and three.js from cdnjs and jsDelivr, and fonts from Google Fonts. If your sandbox blocks those, the page renders without its fonts and motion. Judge copy and layout only, and say so.
4. If you can't run a browser, read `src/body.html` directly; it is plain, readable HTML.

## How to make a change

- Edit `1-site-source/` only. Never hand-edit `dist/` or `2-ready-to-deploy/`.
- Rebuild, take screenshots of every section you touched at desktop and phone width, and look at them.
- After any change to the form, the problem wall or the CTAs, run `python3 e2e.py` with the dev server running. It must report `h1_count: 1`, a filled `problem_prefill`, `ty_title` starting "Got it", one `generate_lead` event, and no errors, on both desktop and phone.
- Then copy `dist/site/*` into `2-ready-to-deploy/` (keep `.vercel/`), add an entry to `CHANGELOG.md`, and hand back the whole folder as a zip.
- Tell the person what changed in a few lines, and what they need to do (usually: deploy).

## Technical invariants (breaking these breaks the page)

- `{{...}}` placeholders in the HTML are filled by `build.py`. An unfilled one stops the build.
- "The leak" (`#problem`) has exactly three `<li data-slice>` lines plus `.burn__thesis`. `app.js` animates exactly four elements.
- The journey (`#services`) has eight `<li class="stage">` and eight names in `.journey__track`, in the same order.
- Problem wall: button `pbN-tab` controls panel `pbN`. Each panel has a hidden `<ul class="ppanel__levers" hidden>`; `lead.js` reads it to pre-tick the form. Allowed values: Paid ads, SEO, AEO + GEO, Website, Measurement (and "Audit first", which maps to nothing).
- Receipts: `<article class="receipt" id="receipt-00N">` with `.who h3`, a `dl` with "The problem" and "The move", `.lines`, `.total`. `build.py` parses that structure into llms.txt. Proof links (`#receipt-007`) must resolve. The "your brand" receipt stays last.
- FAQ: `<details class="qa"><summary><h3>Q</h3><i></i></summary><div class="ans">A</div></details>`. `build.py` turns these into FAQPage JSON-LD.
- Every CTA is `<a href="#start" data-cta="..." data-where="...">Get Quote</a>`. Tracking reads the data attributes.
- Form labels in `lead-schema.json` are the Google Sheet's column names and are re-checked server-side in `api/lead.js`. Renaming one starts a new column.
- One `<h1>` per page.
- Images are WebP. Work images 480 x 600, team portraits 560 px tall with transparent background, client logos white on transparent at 112 px tall, step images 720 x 900.
- No tracking tags hard-coded in HTML. IDs go in `site.config.json`; GTM does the rest. Never set Consent Mode to granted everywhere.
- Reduced motion (`html.rm`) must still show the full page with every effect off.

## Kevin's rules (from five rounds of feedback)

**Structure and layout**
- The page is a centred story you walk through, not a pitch deck. Left alignment only where reading needs it: form fields, FAQ answers, receipts.
- Fewer elements. No eyebrow labels (small caps or mono text above a heading). At most one short line under a headline. The hero is the headline, one line, one button and the numbers ticker. Nothing else.
- Keep navigation familiar: Services, Results, Work, Process, FAQ.
- Only one negative "burn" moment (the leak). The page turns positive straight after. No spend calculators or "money burned while you scrolled" meters; Kevin removed those.
- Show real humans: the team lineup and Kevin's note stay.

**Copy**
- Short, simple and a little witty. Humble about ourselves, specific about results.
- The pitch: ads are one step; we build and run the whole journey, from the first scroll to the second order, and judge it on revenue.
- Every button says "Get Quote". No calendar booking links; every CTA scrolls to the on-page form.
- Numbers come only from `numbers.json` (with a source) or a cited stat. Never invent figures. Case studies show the client category, not the name, unless the client has agreed.
- No emojis anywhere.

**Brand**
- Name: Millennial Labs. Logo: the ML bolt and wordmark, mono (white on dark, black on light), from `src/sprite.html`.
- Colours: black, white, one yellow accent `#FFD43B` (deep `#E3A800` on white). Green `#1E9E5A` / `#3CCB7F` only for money coming back. Kevin rejected orange as a cliché and doesn't want blue or plain green as the accent.
- Type: Archivo (headlines), Instrument Serif italic (the yellow phrase), Geist (body), Geist Mono (numbers, small labels).

**Motion**
- Effects must carry meaning and never add friction: no scroll-jacking, the nav always works, every button goes straight to the form.
- Keep: the floating money with its lens bend, slice tears on the pain lines and the "Receipts." heading, the warp tunnel through the journey, liquid glass on the nav, story bar and form, light sections opening out of the dark.

## Deploying

- **Now (Dec 2026):** the site is published by GitHub Pages from the public repo `millenniallabsin/ml-growth-site` (workflow `.github/workflows/pages.yml`). Push to `main` and it goes live. The notes below about Vercel are from the original handover.

- Vercel project `yield-by-millennial-labs` under Kevin's account. From `2-ready-to-deploy/`: `npx vercel@latest --prod --yes`. Needs a login with access to that account; you can't do it from a sandbox without one, so tell the person the command.
- Live address today: https://yield-by-millennial-labs.vercel.app, behind Vercel Authentication (only logged-in account members can open it).
- Domain not decided. When it is: `SITE_DOMAIN=https://the-address python3 build.py`, then deploy.
- The quote form needs `LEAD_WEBHOOK_URL` and `LEAD_WEBHOOK_SECRET` set in Vercel (see `5-guides/SETUP-LEAD-FORM.md`). Until then it shows email and WhatsApp fallback buttons. Never post the secret anywhere public.

## Open items

The full list, with what's needed for each, is at the end of `TEAM-HANDOVER.md`. The launch blockers: connect the form, sign off the headline numbers (spend ₹6 Cr+ vs ₹7.5 Cr, brands 120+ vs 183+, revenue ₹45 Cr+), pick the ad-call phone number, confirm the one-working-day reply promise, add tracking IDs, pick the domain, open the site to the public, get the privacy notice reviewed, deploy.
