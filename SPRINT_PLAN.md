# CVision: Sprint Plan

From senior project to a public product people actually use.

---

## 1. What CVision is

**Paste a job description, then upload your CV. CVision tells you honestly whether you fit, and what to do next.**

```
            ┌──────────────┐     ┌──────────────┐
            │ Job          │     │ Your CV      │
            │ description  │     │ (PDF/DOCX)   │
            └──────┬───────┘     └──────┬───────┘
                   ▼                    ▼
          Extract requirements    Extract profile
          (must-have / nice)      (skills, experience, education)
                   └────────┬───────────┘
                            ▼
                 Match requirement by requirement,
                 each with evidence quoted from the CV
                            ▼
        ┌───────────────────┼────────────────────┐
        ▼                   ▼                    ▼
   STRONG MATCH        CAN OPTIMIZE         NOT QUALIFIED YET
   "Apply."            Skills are there,    Must-haves missing.
                       but hidden/weak.     → Skill gap list
                       → Generate a CV      → Learning plan
                         tailored to the JD   → Re-check later
                         using ONLY what's
                         really in your CV
```

The second product is the **CV builder**: pick a template, fill it in (or start from an optimized CV), and download a clean PDF.

**One rule over all the others: never make up skills.** The optimizer may rephrase, reorder and highlight. It must never add a skill or experience the person doesn't have. That honesty is what makes the product different from every "AI resume" tool out there.

---

## 2. How we work

Every sprint runs in the same loop:

1. **Decide.** We start with the "Architect's corner" questions. **You** make the calls, and I give you the trade-offs.
2. **Record.** Each decision becomes a short note in `docs/decisions/` (what we chose, the options, and why). This is your portfolio of architectural thinking.
3. **Build.** I implement it. You review the changes and ask "why" about anything.
4. **Demo.** We run it and check the sprint's "done when" list together.

The suggested sprint length is **1 week**. Change it to fit your schedule.

---

## 3. Sprints

### Sprint 0: Foundation (small, do first)
**Goal:** a safe, versioned base to build on.

- [x] `git init`, first commit, push to a GitHub repo
- [x] Fix the login-forging hole: real `SECRET_KEY`, and the server refuses to start without it
- [x] Fix the broken routes: `/cv-builder` → `/build`, and Dashboard opens saved CVs with their ID
- [x] Remove the unused copies (`alllogic.py`, `resumelogic.py`, `request_handler.py`)
- [x] Clean up `.env.example` and write a real root `README.md`

**Architect's corner**
- One repo holding frontend and backend (monorepo), or two repos?
- What's the project called publicly: CVision, or something else? (Check that the name and domain are free.)

**Done when:** the code is on GitHub, nobody can forge a login, and the save/optimize flows don't dump users on the home page.

---

### Sprint 1: Design system + landing page (no more "AI slop")
**Goal:** a landing page that looks designed by a person, for a reason.

What's there now and has to go: the dark navy + cyan glassmorphism, blur everywhere, emoji icons, every block fading up in the same stagger, the centered generic hero, and vague copy ("ResuMind AI", "stand out to recruiters").

- [x] Pick a brand direction: type pairing, a restrained palette, spacing scale, radius, and one accent
- [x] Write it as design tokens (CSS variables) in one place
- [x] **New hero:** headline and CTA on the left. On the right, a **stack of real-looking CV templates** layered on each other, with an **animated cursor** that moves across them: it highlights a skill, flips to the next template, and drops a match score. It should feel like watching the product work.
- [x] Rebuild the sections below the hero around the real flow (JD → audit → optimize or learn), with real copy instead of filler
- [x] Compress the images (two are about 10 MB each). Removed: the page no longer needs photos.
- [x] Respect `prefers-reduced-motion`, keep it responsive, and get the contrast right

**Architect's corner**
- Light, dark, or both? (A CV is a paper object. A light, paper-like look could set you apart.)
- Keep Framer Motion for the hero animation, or use plain CSS/JS? (Bundle size against control.)
- Do the hero CVs show fake people or obvious sample names? (Never real people.)

**Done when:** someone sees the hero for 5 seconds and can say what CVision does.

> Status: built on branch `sprint-1-2-redesign`, waiting on founder review. See [docs/reports/sprint-1-2-review.md](docs/reports/sprint-1-2-review.md).

---

### Sprint 2: App screens on the new design
**Goal:** the app inside matches the landing page.

- [x] Shared components: Button, Input, Card, Badge, Modal, empty/loading/error states
- [x] Redesign Login/Signup, Dashboard, Templates, Analyze and CV Builder
- [x] Dashboard: remove the emojis and fake "stats", and show what matters (recent analyses, saved CVs, next step)
- [x] Replace `alert()` pop-ups with proper in-page messages

**Architect's corner**
- Keep plain CSS files, or switch to Tailwind / CSS modules? (Consistency against learning curve.)
- Where does API code live? (One `api.js` client instead of `fetch` copied into every page.)

**Done when:** every screen uses the shared components and tokens, and there's no leftover glassmorphism.

---

### Sprint 3: Matching engine v2 (the core product)
**Goal:** an honest, explainable audit of a CV against a JD.

- [x] Step 1: JD → structured requirements (`must_have`, `nice_to_have`, and for each: skill, level, years)
- [ ] Step 2: CV → structured profile (not needed for Sprint 4: the optimizer and the honesty check read the CV text directly; revisit for the builder in Sprint 5)
- [x] Step 3: match each requirement → `met` / `partial` / `missing`, **with the CV sentence that proves it**
- [x] Verdict rules in **code**, not left to the AI's mood. Example: any must-have missing → "Not qualified yet".
- [x] Validate the AI output against a schema, and show a real error when it fails. **No fake scores.**
- [x] Stop the AI calls from freezing the server (async or background work)
- [x] Limits on upload size and text length, and drop `.doc`
- [x] Results page: a requirement checklist with evidence, verdict, and score breakdown

**Architect's corner**
- One big AI call, or a pipeline of small steps? (Cost and speed against accuracy and debuggability.)
- Which AI provider and model, and what's the cost per analysis? Set a budget.
- Should the score come from the AI, or be calculated from the checklist? (Calculated = explainable and stable.)
- Wait for the response, or use a background job with a progress state?

**Done when:** the same CV + JD gives the same verdict every time, and every "met" points to real CV text.

**Shipped (Sprint 3):** matching engine v2 (`app/services/matching.py`): one JSON-mode call at temperature 0, schema validation, every quote checked against the CV, score and verdict calculated in code, AI work off the event loop. Structured JSON logs with request IDs (`app/logging_setup.py`). 18 tests. New overview page: summary sentence, paste box, skill field, filed checks, real CV pages.

---

### Sprint 4: Optimize, or learn
**Goal:** both outcomes of the audit lead somewhere useful.

- [x] **Optimize:** generate a tailored CV from the profile, using only skills with evidence
- [x] Show a **before/after diff** of what changed and why
- [x] A check that flags any skill in the output that isn't in the original CV
- [x] **Learn:** for each missing must-have: what it is, why the job needs it, how to learn it (type of resource and rough time), and how to prove it on a CV
- [x] "Re-check": re-run the audit later with an updated CV and show the progress

**Architect's corner**
- How do we *guarantee* no made-up skills? (A prompt alone isn't a guarantee. What does the code check?)
- Do learning resources come from the AI, a list we curate, or both? (AI links can be broken or made up.)

**Done when:** an optimized CV never contains a skill the person lacks, and a "not qualified" result always comes with a concrete plan.

**Shipped (Sprint 4).** The optimizer works from the checklist and the CV text (the separate structured profile was not needed). The guarantee is code, not the prompt: after the AI answers, `services/honesty.py` drops listed skills the CV never mentions, drops sentences that claim a missing skill or use inflating words ("expert", "seasoned") the CV doesn't use, and keeps a change only if its "before" is real CV text. The builder shows what changed and what the check removed. Learning plans come from the AI but with no links or course names (those are the parts AI invents); they say the type of resource, the hours and how to prove it. Re-check reruns the same job with the base CV and shows what moved; the old check is kept but hidden from the jobs list.

---

### Sprint 5: CV builder + real templates
**Goal:** templates that actually look different, with the preview matching the PDF.

- [x] 3–4 truly distinct templates. Today the PDF looks the same whatever you pick.
- [x] Live preview in the browser that matches the downloaded PDF
- [x] Edit an existing CV, autosave, rename, duplicate, delete
- [x] Download always uses the latest edits
- [x] Safe PDF text (characters like `<` currently crash it)

**Architect's corner**
- How are PDFs made: ReportLab drawing code, or HTML → PDF (one template feeds both preview and PDF)?
- Where are templates defined: in code, or as data in the database?

**Done when:** the preview and the PDF look the same, and switching templates visibly changes the design.

**Shipped (Sprint 5):** four layouts in code ([0008](docs/decisions/0008-cv-templates-in-code.md)). The PDF is printed by locked-down headless Chromium from the preview's own HTML ([0009](docs/decisions/0009-pdf-from-the-preview.md)); page breaks were measured to match the preview, which now flows onto more pages with markers. Autosave with version numbers and a conflict banner ([0010](docs/decisions/0010-autosave-with-versions.md)). Saved CV cards get Rename, Duplicate, Download PDF and Delete. ReportLab, `seed_templates.py` and `/api/templates` are removed. 17 new tests (65 in all), including real Chromium tests for escaping, multi-page output and network blocking.

---

### Sprint 6: Production-ready
**Goal:** safe to put in front of strangers.

- [x] Security: CORS limited to your domain, ~~login rate limiting~~ (done, [0007](docs/decisions/0007-passwordless-otp.md)), ~~password rules~~ (no passwords now), lowercase emails, unique-email index, no raw errors sent to users
- [x] Upgrade the risky packages (`python-jose` → `PyJWT`, `PyPDF2` → `pypdf`)
- [x] Tests for auth, matching rules and the no-made-up-skills check
- [x] GitHub Actions: lint + tests on every push (`.github/workflows/ci.yml`; first green run on GitHub still to come)
- [ ] Deploy: frontend host, backend host, MongoDB Atlas, environment secrets (setup is ready: [DEPLOY.md](docs/DEPLOY.md); the accounts and secrets are still to do)
- [x] Privacy: CVs are personal data. "Delete my data", a retention policy and a privacy page ([0012](docs/decisions/0012-delete-my-data.md))
- [x] Error monitoring (on once `SENTRY_DSN` is set) and a monthly cap on AI spend ([0013](docs/decisions/0013-ai-budget-and-model.md))
- [ ] Test the new AI model (`gpt-6-luna`) with a real key: `gpt-4o-mini` stops on 14 January 2027
- [x] Explainable results: why this verdict, the score math, what would change it ([0011](docs/decisions/0011-explainable-results.md))

**Architect's corner**
- Where do you host? (Free tiers against cold starts against cost.)
- Do we store uploaded CV files, or only the extracted text? And for how long?

**Done when:** it runs at a public URL, tests pass in CI, and a user can delete their data.

---

### Sprint 7: Launch
- [ ] Final landing copy, real screenshots, a demo video or GIF
- [ ] Simple analytics that respect privacy, and a feedback button
- [ ] GitHub README with screenshots and an architecture diagram
- [ ] Launch posts (LinkedIn, X, Reddit, Product Hunt) and a list of your first 20 users

---

## 4. Decision log

| # | Sprint | Decision | Choice | Why |
|---|--------|----------|--------|-----|
| 1 | 0 | Monorepo or two repos | Monorepo | One dev; features touch both sides ([0001](docs/decisions/0001-monorepo.md)) |
| 2 | 0 | Public name | CVision (private repo until ready) | Strong meaning for the founder ([0002](docs/decisions/0002-name-and-visibility.md)) |
| 3 | 0 | Missing SECRET_KEY | Fail fast at startup | Safe and obvious beats silent and dangerous ([0003](docs/decisions/0003-required-secret-key.md)) |
| 4 | 1 | Light / dark theme | Both, follows the system setting, toggle in nav | CV sheets stay paper-colored in both |
| 5 | 1 | Design concept | "Editor's blue pencil" (proposed) | Comes from document review, not AI clichés ([0004](docs/decisions/0004-design-concept-blue-pencil.md)) |
| 6 | 1 | Google sign-in | Own button + token verified by backend | Fits the design, no new packages ([0005](docs/decisions/0005-google-sign-in.md)) |
| 7 | 2 | AI failure behavior | Error, never fake results | Honesty is the product ([0006](docs/decisions/0006-no-fake-ai-results.md)) |
| 8 | 2 | Where API code lives | One `src/lib/api.js` client | One place for errors, timeouts, auth |
| 9 | 4→5 | Sign-in method | Passwordless email codes + Google; 5-min codes, 3 tries, layered rate limits | No passwords to leak or reset ([0007](docs/decisions/0007-passwordless-otp.md)) |
| 10 | 5 | Where templates live | In code: fixed layout keys, each CV stores one | A design can't be described as data; no seed step ([0008](docs/decisions/0008-cv-templates-in-code.md)) |
| 11 | 5 | How PDFs are made | Headless Chromium prints the preview's HTML, locked down | One template for preview and PDF; no drift ([0009](docs/decisions/0009-pdf-from-the-preview.md)) |
| 12 | 5 | Saving | Autosave + version check (409 on conflict) | No lost work, no silent overwrite across tabs ([0010](docs/decisions/0010-autosave-with-versions.md)) |

*(Fill in as we go. Every row gets a longer note in `docs/decisions/`.)*
