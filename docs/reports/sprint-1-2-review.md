# Sprint 1 + 2 review: redesign, auth, app screens

**Branch:** `sprint-1-2-redesign` (not merged, not pushed)
**For:** Lawrance's review. Reply with feedback on any numbered item and I'll change it.

---

## What you'll see

| Area | Before | Now |
|---|---|---|
| Landing | Separate glassmorphism sections, emoji, fake stats and testimonials, ~20 MB of photos | One page: hero, How it works, Three honest answers, our promise, Templates, Questions, final CTA. ~450 KB total. |
| Hero | Centered slogan | **Live demo**: a lens reads a CV against a job description. Evidence is highlighted in blue pencil with margin notes, requirements get ticked, Kubernetes is circled in red pen as the gap, and a verdict slip lands. It loops, pauses off-screen, and shows a still frame for people who turn off motion. |
| Brand | Text only | New mark (a CV sheet with a reading lens), favicon, blue-and-white palette, light + dark themes that follow the system setting with a toggle. |
| Auth | Login went to the dashboard **even with a wrong password** | Split layout, Google button (official logo and colors), show/hide password, inline errors, returns you to the page you were trying to open. |
| App | Emoji sidebar, `alert()` pop-ups | Sidebar on desktop, a spring drawer on mobile, toasts, a confirm dialog for delete, skeleton loading, empty states that tell you what to do. |
| Check a CV | CV first, then JD | **JD first, then CV** (your flow). Drag-and-drop, staged progress, a verdict page (Strong match / You can optimize / Not qualified yet), and results reopen from a link. |
| CV builder | Download used stale data; first save kicked you to the home page | Live preview sheet, skills as tags, unsaved-changes guard, Download always saves first. |

To run it: start the backend (`python main.py` in `CVision-Backend`) and the frontend (`npm run dev` in `CVision-Frontend`), then open http://localhost:5173.

---

## ⚠️ Two things only you can do

1. **Add a real OpenAI key.** `CVision-Backend/.env` still has `OPENAI_API_KEY=your_key_here`. **The AI analysis has never actually run**: the old code hid that by inventing a 70% score. Now the app shows "The AI analysis failed" instead of lying. Get a key at platform.openai.com → API keys and paste it into `.env`.
2. **Switch on Google sign-in (optional).** Create an OAuth client ID ("Web application") in Google Cloud Console → APIs & Services → Credentials. Add `http://localhost:5173` under *Authorized JavaScript origins*, then put the ID in `.env` as `GOOGLE_CLIENT_ID=...`. Until then, the button explains that it isn't set up.

---

## Trade-offs for your decision

Each one is a choice I made so I could keep moving. Say "keep" or "change" for each.

**T1. Design concept: "the editor's blue pencil."** CVision marks up your CV the way an editor marks up a manuscript, with blue for matches and red pen for gaps. *Alternative:* a more "techy" AI-scanner look (scan lines, grids). I chose paper because it's what a CV actually is, and it doesn't look like every other AI tool. → [ADR 0004](../decisions/0004-design-concept-blue-pencil.md)

**T2. Hero is split left/right, not centered.** The right side is the demo itself, so it earns the space, as you asked. *Alternative:* a centered headline with the demo below. That works better on very small phones, where the demo text gets tiny (~9px).

**T3. A reading lens instead of a mouse cursor.** You mentioned an animated pointer. A lens says "CVision is reading" where a cursor says "someone is clicking". Easy to swap if you prefer the cursor.

**T4. The sample person in the hero is "Jordan Ellis, Lagos", applying to "Lumen Health".** Both are fictional, and the Lagos detail gives it a real place. Change the city or name to whatever fits your audience.

**T5. Fonts are Schibsted Grotesk (interface) + Newsreader (documents), loaded from Google Fonts.** *Trade-off:* it's an external request. *Alternative:* self-host the font files for privacy and speed (Sprint 6).

**T6. Verdict thresholds are temporary:** 80+ = Strong match, 55–79 = You can optimize, under 55 = Not qualified yet (`src/lib/verdict.js`). This is a stopgap. Sprint 3 should decide the verdict from the **requirement checklist** in code, not from one AI number.

**T7. Landing copy describes where the product is heading** (for example, "each requirement is marked met, partly met or missing"). The backend gives strengths/weaknesses today, and the true per-requirement checklist is Sprint 3. Fine while we're private, but it **must be true before launch**.

**T8. No testimonials or user numbers.** The old ones were made up. We add real ones after launch.

**T9. Pricing isn't mentioned anywhere.** Decide free / freemium / paid before Sprint 7.

**T10. Google sign-in uses our own button + the token flow, verified by the backend.** It links to an existing account with the same verified email. → [ADR 0005](../decisions/0005-google-sign-in.md)

**T11. The template thumbnails are abstract layouts**, not real renders. The PDF still uses one style whatever template you pick (fixed in Sprint 5).

**T12. Mobile hero:** the demo is shown scaled down under the text. *Alternative:* show only the CV sheet and verdict on phones, with bigger text.

---

## Backend changes (architecture)

- **Honest failures:** AI errors return 502 with a clear message and save nothing. AI output is validated before saving. → [ADR 0006](../decisions/0006-no-fake-ai-results.md)
- **Auth:** emails lowercased (older mixed-case accounts still work), password of 8–128 characters, no crash on malformed tokens, the `/google` and `/providers` endpoints, and validation errors no longer echo back the submitted password.
- **Limits:** CV upload is capped at 5 MB, the job description at 15,000 characters (controls AI cost), and `.doc` is rejected with a helpful message.
- **No more blocking:** auth endpoints are plain `def`, so FastAPI runs them in a thread pool. The CV and analysis routers still need the same change (Sprint 3).
- **History** now stores the job title, company and CV file name, so the dashboard can show "Frontend Engineer at Lumen Health" instead of an ID.

## Not done yet (planned)

- **Rate limiting** on login, signup and analysis. You said we'd discuss the API hardening. Proposal: a per-IP and per-user limit (for example 5 logins/min, 20 checks/day), stored in MongoDB or Redis.
- Analysis/CV routers to plain `def`, and the "404 shows up as 400" bug (Sprint 3).
- Real template rendering in the PDF, and safe PDF text (Sprint 5).
- CORS lock-down, upgrading `python-jose` / `PyPDF2`, tests, CI (Sprint 6).

## How it was checked

- `eslint`: clean. `npm run build`: passes.
- Clicked through in the browser against a **throwaway in-memory database** (your Atlas data wasn't touched): signup (including errors), dashboard, templates, builder save, PDF generation, the results page, light and dark themes, the mobile menu and drawer.
- The results page was checked with a **sample AI answer**, because there's no real OpenAI key yet. Real AI output hasn't been seen in the new UI.
- Not tested: Google sign-in end to end (needs your client ID), and real phones (only the emulated 375px width).
