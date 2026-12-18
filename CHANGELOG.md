# Changelog

Newest first. Add an entry for every change you hand back: the date, what changed, and anything someone has to do next (deploy, approve, connect).

## v6 (in progress, Dec 2026): fixes from the V3 feedback

- Journey tunnel: each of the 8 stages gets about 60% more scroll room and holds longer before flying to the next. The stage names at the top (See, Search, Ask...) are now clickable and jump to that stage.

## v5.1, 17 Nov 2026: Get Quote
- Every call to action now says "Get Quote" (nav, hero, story bar, journey end, problem wall, receipts, fit, form button). The story bar chapter for the form is "Your quote".
- Form fallback email subject and the Apps Script alert now say "quote request". Form fields and the lead sheet are unchanged.
- FAQ pricing answer ends "You get a quote once we've seen your accounts."

## v5, 17 Nov 2026: Millennial Labs, fewer elements
- Dropped the Yield name. The premium performance-marketing service now carries the Millennial Labs name. The ML bolt and wordmark were traced to clean vectors from the original ML logo files and replace the Yield logo everywhere: nav, receipts, footer, fit quote, thank-you and privacy pages, favicon, app icons and share image.
- Title, description, JSON-LD (Organization is now Millennial Labs itself), llms.txt, privacy, thank-you, alert emails and lead IDs (`ml_...`) all say Millennial Labs.
- Removed every eyebrow label, the second hero button, the "What happens next" chips in the hero, stage numbers, "What we build" labels, "What we'd do first", the lever chips on the problem card (still in the page, hidden, for the form pre-fill), and the strip under the team lineup.
- Cut copy to one short line per stage, section intro and process step. The journey, process and FAQ sections lost their intro paragraphs.
- Hero is now: headline, "Ads are one step. We run the whole journey, and judge it on one number: revenue.", one button, the numbers ticker.
- Not deployed yet. Domain still undecided.

## v4, 24 Sep 2026: a centred story, the whole funnel, effects
- Kevin said the text felt like a pitch deck: the whole page moved to one centred axis.
- Full-funnel pitch: services became "The whole journey", a scroll-driven fly-through of eight stages (See, Search, Ask, Land, Decide, Buy, Experience, Return), ending on measurement.
- Effects added where they carry meaning: lens bend on the money layer, slice shift on pain lines, warp tunnel, liquid glass on nav, story bar and form, word-by-word reveal on the turn, receipts in a 3D coverflow.
- Client logo ticker replaced the text list of clients. The money-exchange client is Al Jadeed Exchange (AJX).

## v3.1, 24 Sep 2026
- Hero rearranged, and the AI answers demo became a ChatGPT-style window, labelled "Illustration".

## v3, 24 Sep 2026: lead form
- Calendar booking removed. Every CTA scrolls to an on-page six-question form, then a /thank-you page.
- Leads go through a Vercel function to a Google Apps Script that writes to a Google Sheet and emails Kevin, with email and WhatsApp fallback buttons if saving fails.
- One source of truth per setting: numbers.json, site.config.json, lead-schema.json. "6x+ average ROAS" removed for lack of a definition.
- Privacy notice draft, Consent Mode defaults, 90-day storage of click IDs and UTMs.

## v1 to v2.1, 22 to 23 Sep 2026
- First builds as "Yield by Millennial Labs". Kevin's early feedback, still in force: too much burning and negativity at the start (curtain burn, calculator and burn meter removed), the hero shouldn't look like a SaaS template, navigation must be familiar, show real humans, dynamic effects without friction. Team lineup trimmed to current members. Orange rejected as a cliché accent.
