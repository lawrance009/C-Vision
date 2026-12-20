# 0009: The PDF is printed from the preview, by headless Chromium

- **Status:** Accepted
- **Date:** 2026-12-21
- **Sprint:** 5

## Context
The PDF was drawn by ReportLab: a second copy of every template, in different code from the React preview. The two drifted (every PDF looked the same whatever you picked), and text with `<` or `&` crashed it, because ReportLab reads them as markup.

## Options
1. **Keep ReportLab** and write each template twice. Fast and light, but two copies drift forever.
2. **Print in the browser** (`window.print()`). No server work, but every browser prints differently and users get a print dialog, not a file.
3. **Headless Chromium on the server.** The browser turns the preview into static HTML; the server prints that HTML with Playwright. One template feeds both.

## Decision
**Option 3.**
1. `src/lib/cvPdf.js` renders `CVDocument` to static HTML (`renderToStaticMarkup`), adds `cv.css` plus print rules (`@page` A4 margins, no breaks inside a job entry), and POSTs it to `/api/cv/pdf`.
2. `app/services/pdf_render.py` prints it with Chromium and returns the file.

React escapes text, so `<` and `&` arrive as `&lt;` and `&amp;`: the crash is gone by design.

### The HTML comes from the user, so Chromium is locked down
| Guard | Why |
|---|---|
| JavaScript off | Nothing in the page can run |
| All requests blocked except `https://fonts.googleapis.com` / `fonts.gstatic.com` and `data:` | The server can't be used to reach localhost, internal addresses or files (SSRF) |
| 1.5 MB HTML limit | No giant documents |
| 2 renders at a time, 20 s timeout | Each Chromium costs a few hundred MB; floods queue up instead of crashing the server |
| 20 PDFs per user per 10 min | Rate limit, like sign-in ([0007](0007-passwordless-otp.md)) |

Each render gets its own Proactor event loop. On Windows, uvicorn's `--reload` switches Python to an event loop that can't start child processes, and Chromium is a child process.

## Consequences
- The preview and the PDF use the same markup and CSS, and were measured to break pages at the same place. The preview shows dashed "Page 2" markers where pages will break.
- `cv.css` must be self-contained (its own reset), because the app's global CSS isn't in the PDF. Missing that made the PDF 938px wide and shrink to fit; a test of the measurements caught it.
- Setup needs a one-time `python -m playwright install chromium` (~150 MB). The deploy image must include it (Sprint 6).
- A PDF takes 2–10 seconds. Fine for a download button; a pool of warm browsers is the fix if that ever matters.
- Fonts load from Google Fonts. Self-hosting them would remove that last outside request (privacy, Sprint 6).
