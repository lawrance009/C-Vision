# 0008: CV templates live in code, not in the database

- **Status:** Accepted
- **Date:** 2026-12-21
- **Sprint:** 5

## Context
Templates used to be rows in a `cv_templates` collection, filled by `seed_templates.py`. Each CV pointed at a row with `template_id`. But a row was only a name and a color: the actual look was drawn by code (the preview in React, the PDF in ReportLab). So the data could say "Swiss" while nothing in the code knew how to draw Swiss. A fresh database without the seed step showed no templates at all.

## Options
1. **Templates as data.** Lets a non-developer add one, but only if the data can fully describe a design, which it can't without building a design language.
2. **Templates in code.** A fixed list of layout keys. Each key is drawn by one React component and one block of CSS.

## Decision
**Option 2.** The layouts are `modern`, `classic`, `sidebar` and `swiss`:
- `CVision-Frontend/src/lib/templates.js` lists them (name, who it suits, tags).
- `CVDocument.jsx` + `cv.css` draw them.
- `CVision-Backend/app/services/layouts.py` lists the same keys, only to validate what gets saved.

Each CV stores `layout: "<key>"`. An unknown or missing key falls back to `modern`, so old CVs still open.

## Consequences
- Adding a template is a code change, reviewed and tested like any other. That's fine for 4–6 designs.
- No seed step, no `/api/templates` endpoint, and no lookup on every page.
- The two key lists (frontend and backend) must agree. Tests catch a backend mismatch: saving an unknown key returns 422.
- The old `cv_templates` collection in Atlas is now unused and can be dropped.
