# Changelog

Newest first. Add an entry for every change you hand back: the date, what changed, and anything someone has to do next (deploy, approve, connect).

## v11, 28 Dec 2026: one combined version, a road map for the journey on phones
- Combines v9 (the burn, hero notes off the text) and v10 (the creative ring back on phones).
- Phones: the journey is now a road that snakes across the screen, left to right then right to left, one stop per bend. A yellow arrow drives it as you scroll; the road lights up behind it and each stop wakes up. Desktop keeps the tunnel.
- Copy trims (desktop too): "They land." line shortened, "Social media management" chip removed from "They come back.", the "Know what your marketing brings back" line simplified, and the FAQ "Which markets do you work in?" removed (the first FAQ answer and the fit list already say it).
- Not live yet.

## v10, 28 Dec 2026: journey map on phones, the ring is back

- Phones: "Most agencies stop at the click" is now a journey map. One winding path runs through the 8 stops (See to Return); a customer dot walks it as you scroll, the trail lights up yellow behind it and each stop brightens as it's reached. No pictures, no swipe cards. Desktop keeps the tunnel.
- Phones: the creative showcase is the v7 interactive ring again (two rings turning in opposite directions, drag to spin), replacing the flat rows.
## v9, 23 Dec 2026: the burn comes back, hero text stays readable

- Hero notes moved off every word: on phones they sit above the headline, at the far edges and below the button (desktop: around the text, never behind it).
- The burn is back, done differently: bills keep falling on their own paths; in the leak each one catches fire at a random edge, burns with a thin glowing edge, a charred rim and lifting sparks, and is gone before the last pain line. Nothing changes direction or gathers in the middle. Scrolling fast still burns everything before "We run the whole journey".
- three-lite rebuilt (Points and BufferGeometry are back for the sparks).
- Not live yet: waiting on review of the phone screens.

## v8.1, 21 Dec 2026: tweaks

- The money is fully gone before the turn: it stops falling after the pain lines and fades out during "More ad spend isn't always the answer", so "We run the whole journey" opens on a clean screen with only the growth line.
- Hero notes are scattered instead of sitting in an oval: one behind "Creative", one peeking out behind the Get Quote button, the rest at uneven spots.
- Journey cards on phones: the two pictures on each card sit at irregular angles and heights.

## v8, 21 Dec 2026: mobile feedback round two

- Hero money: no fly-in. The notes fade in and float where they are. The first swipe lets them go and they fall like paper: each one sways, tilts and tumbles at its own pace, with motion blur along the way it moves, and a hard swipe pushes them down faster. They keep falling behind the leak lines, then clear before the turn.
- Burning removed everywhere: no burning notes, no ember text, no glowing red specks after the leak. The leak lines now simply rise in and out.
- The turn: "First, fix where customers drop off." is already on screen as the section arrives, so there is no empty black screen to wait through. The turn and the leak are shorter to scroll.
- Journey on phones: the 3D tunnel is replaced by a row of cards you swipe left and right, with the stage names (See, Search, Ask...) as tabs above. About eight screens less scrolling. Desktop keeps the tunnel.
- Image placeholders are back on the journey cards ("Image coming soon"), so you can see where each creative goes.
- Problem wall: 12 problems cut to 8. Removed: "The more I spend, the worse it gets.", "I want to show up first on Google.", "My followers don't turn into customers.", "I've already tried three agencies."
- AI stats: four tiles, 2 x 2 on phones.
- Creative work on phones: two flat rows you swipe sideways (no 3D ring, no up-and-down tilt when held). Receipts lose the 3D tilt on phones.
- Four moves: 2 x 2 tiles on phones (Audit, Plan on top; Launch, Compound below).
- Speed on phones: the money layer draws straight to the screen (no lens pass), fewer 3D effects while scrolling. three-lite rebuilt with the classes gl.js now uses.
- Next: team section changes (waiting on what to change). Merge to main to go live.

## v7, 19 Dec 2026: mobile design corrections (15 screenshots)

- Hero: centred, smaller headline on phones; the floating notes now frame the text (top, sides, bottom) instead of sitting on it, and keep drifting down past the client logos.
- The leak: same money burn, but on phones the burning notes move to just under the line being read so the burn is visible. Each line now burns in (ember glow) and burns away upward instead of the slice tear.
- The turn: the gold sparkle trail is gone. A glowing revenue line climbs past flat ad spend behind "We run the whole journey" and ends on "5.5x on ad spend" (the Decisions number).
- Journey: tighter heading, stage images sit above the text (no overlap), "image coming soon" boxes hidden, stage bar full width with the current stage scrolled into view.
- Problem wall: chips wrap instead of running off the edge. Light sections no longer use the white slide-over on phones.
- AI section: the chat shows in full straight away on phones.
- Receipts: yellow "Swipe to see more results" hint that nudges once.
- Creative: two rings spinning in opposite directions, auto-rotating on phones, tighter spacing.
- Kevin's photo: the "Six questions" tag moved below his face.
- Speed: three.js trimmed to what the money layer uses (~420 KB to ~130 KB gzipped, served from /assets), 3D starts after the page loads, bill textures 1600 to 800 px (536 KB to 142 KB), fewer font weights. The 3D money stays on phones.
- Ticker: "YLD" label now "RESULTS".
- Next: review the PR, merge to main to go live. Text corrections come next.

## v6 (in progress, Dec 2026): fixes from the V3 feedback

- Journey tunnel: each of the 8 stages gets about 60% more scroll room and holds longer before flying to the next. The stage names at the top (See, Search, Ask...) are now clickable and jump to that stage.
- Scroll: the leak and the turn are about 40% shorter with calmer tears; the dashboard collapse is shorter and the final three cards arrive sooner.
- Copy: hero "Creative and performance marketing for growing brands."; leak line "A 38-page report. No clear next step."; thesis "More ad spend isn't always the answer."; turn "First, fix where customers drop off. We run the whole journey."; journey end "Know what your marketing brings back."; AI section "Help customers find you in search and AI answers."; fit "Who we work with." with a softer not-a-fit list; "They come back." without "with friends"; Kevin's note shortened.
- FAQ: pricing, after-the-form, access and reporting questions moved to the top.
- Form: phone is optional (schema, label, server). Get Quote on phones lands on the first field.
- Receipts: removed No. 008 (Ayurvedic health brand), renumbered; fixed proof links that always centred receipt 001 (the global anchor handler was cancelling them); added previous/next arrows; the story bar hides over the receipts on phones.
- Decisions board: ₹30,00,000 spent, ₹1,65,00,000 back, 5.5x (AED and USD scaled to match).
- Creative ring pauses on hover and for 5 seconds after a drag. Floating money no longer drifts over the FAQ or the form fields.
- Team names and roles always visible. Number ticker and logo strip slowed down.
- Logos: removed Essential Traditions by Kayal and StarDa; Godrej, Paudha, Jewel Carpet, Wekynd, Beezie and Pluto added as text placeholders until their logo files arrive (add "file" to their clients.json entries).
- Journey stage images: dashed placeholders (stage__ph) for the Yadom/Wekynd website, Paudha, Wekynd, Jewel Carpet, Yadom, KRTI Herbals, unboxing and retention creatives. Swap each for an <img> when the file arrives.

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
