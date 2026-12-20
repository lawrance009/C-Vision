# 0010: Autosave, with a version number to catch conflicts

- **Status:** Accepted
- **Date:** 2026-12-21
- **Sprint:** 5

## Context
The builder had a Save button. People forget to press it, and the PDF download saved first, so a failed save blocked the download. Autosave fixes that, but brings a new risk: the same CV open in two tabs (or a laptop and a phone). Both autosave, and the last write silently wins, wiping the other's edits.

## Options
1. **Manual save only.** Simple, but lost work when people forget.
2. **Autosave, last write wins.** Simple, but silently loses edits across tabs.
3. **Autosave + optimistic concurrency.** Every CV has a `version` number. A save says "I'm editing version 7". The server only accepts it if the CV is still at 7, then makes it 8.
4. **Live collaboration** (like Google Docs). Far too much for one person editing their own CV.

## Decision
**Option 3.**
- **Server:** `PUT /api/cv/{id}` matches on `_id`, owner and `version` in one `find_one_and_update`, with `$inc: {version: 1}`. That makes it atomic: two saves can't both win. No match means someone saved first, so it returns **409** with `{reason: "conflict", current_version}`. `force: true` overwrites on purpose. CVs saved before this change count as version 0.
- **Browser:** saves 1.5 s after typing stops. Only one save is in flight; edits made during it trigger one more save after it. The status reads Saving… / All changes saved / Couldn't save (retries on the next edit, or with Retry) / Not saved. Ctrl+S saves now, leaving the page flushes, and closing the tab with unsaved edits asks first.
- **On a 409** autosave pauses and a banner offers **Keep my version** (force) or **Load the other version**.

## Consequences
- No lost work in the common case, and no *silent* loss in the two-tab case.
- "Keep my version" overwrites the other tab's edits entirely. Merging field by field is possible later if people hit this often.
- The PDF is printed from what's on screen, so download no longer waits for a save.
