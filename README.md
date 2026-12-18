# Millennial Labs growth site

The Millennial Labs performance marketing landing page. Start with `START-HERE.md` and `CLAUDE.md`.

## How it goes live

GitHub Pages publishes `2-ready-to-deploy/` on every push to `main` (see `.github/workflows/pages.yml`).

- Every push to `main` updates the live site.

## Making a change

1. Edit files in `1-site-source/` only.
2. `cd 1-site-source && python3 build.py` (Python 3, standard library only).
3. Copy the build into the deploy folder: `cp -r dist/site/. ../2-ready-to-deploy/`
4. Add a line to `CHANGELOG.md`, commit, push. GitHub Pages picks it up within a minute or two.

## Quote form and internal docs

On GitHub Pages the quote form cannot reach `/api/lead`, so it shows email and WhatsApp buttons instead. Internal docs (team handover, lead-form setup, tracking plan, Apps Script) are kept out of this public repository, in the team's project files.
