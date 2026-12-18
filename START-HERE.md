# Millennial Labs Growth Site

This folder is everything for the Millennial Labs growth website (v5, 17 Nov 2026): the editable source, the ready-to-deploy site, the brand kit, every image, the setup guides and a brief for Claude.

## To carry it forward with Claude

1. Drop `ML-Growth-Site.zip` into a new Claude chat.
2. Paste this, with your task at the end:

> This zip is the Millennial Labs growth website. Unzip it, read CLAUDE.md in full, build the site and look at it, then help me with: [what you want]. When you're done, give me back the updated folder as a zip and add an entry to CHANGELOG.md.

3. Keep the zip Claude gives back. That's the new latest version; use it next time, not this one.

## What to read

- `TEAM-HANDOVER.md`: links, the page section by section, how to update each part, build and deploy steps, the quote form, tracking, brand rules, and the 20 open items.
- `CLAUDE.md`: the brief for Claude. Worth a skim for humans too: it lists Kevin's rules for the site.
- `CHANGELOG.md`: what changed in each version.

## Folders

- `1-site-source/`: edit here, then run `python3 build.py`.
- `2-ready-to-deploy/`: the built site. Deploy with `npx vercel@latest --prod --yes` from inside it.
- `3-brand-kit/`: ML logos (SVG and PNG), icons, share image, and the original logo files.
- `4-images/`: every image on the page, sorted by section.
- `5-guides/`: lead form setup, tracking plan, technical notes, the Apps Script.

The internal guides (5-guides, TEAM-HANDOVER.md) are kept out of this public repository.
