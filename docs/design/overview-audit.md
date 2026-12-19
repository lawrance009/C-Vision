# Overview (dashboard) audit and draft

Status: approved and built (overview, Jobs page, base CV in the check form). Analysis page waits for the blueprint.
The analysis page waits for your blueprint.

## 1. How this was studied

Signed-in dashboards are behind accounts. I did not create accounts on these sites: that needs your OK, plus a password only you should type.

So I studied each product's own tutorials and help centre, its product pages with real app screenshots, and independent reviews:
- Teal: product page with editor screenshots, plus reviews.
- Jobscan: full official tutorial.
- Kickresume: help centre, with a dashboard screenshot.
- Resume.io: help centre and reviews.
- Enhancv, Rezi and FlowCV: reviews and comparisons.

Where a point comes from a review rather than something I saw, the table says so.

If you want a deeper look, sign up for free accounts yourself (Teal and Jobscan matter most) and take screenshots. Then I can audit the real screens.

## 2. What each product shows first

| Product | Opens on | First goal it pushes | Strong | Weak |
|---|---|---|---|---|
| **Teal** | Job tracker: a table of saved jobs with stages (bookmarked, applied, interviewing...) | Save a job, then tailor a resume to it | The job is the unit: a resume, its match and its stage all hang off one job. Editor lets you tick which bullets go in each tailored resume, from one master profile. Calm, friendly UI. | Reviewers say it's three products in one, which confuses. The match score is a keyword count with no proof. Too much for someone applying to a few jobs. |
| **Jobscan** | Dashboard with latest scan, LinkedIn scan, upcoming interviews, and "new scan" | Paste a CV and a job, get a match rate | Clear single action (scan). Report is ordered by priority (searchability, hard skills, soft skills). Builder starts with three honest choices: import, LinkedIn, or from scratch. | The score is the product, and it rewards keyword stuffing. Dense, dated UI. Resume manager is hidden in an account dropdown. |
| **Kickresume** | "Welcome back" plus a grid of tool tiles grouped by category (seen in its help screenshot) | Pick a tool | Everything is one click away. "Section analysis" gives feedback per CV section. | A launcher, not a dashboard: it shows tools, not *your* progress. No next step. Many equal tiles mean no hierarchy. |
| **Resume.io** | Documents: resumes and cover letters, with live thumbnails (help centre, reviews) | Finish your resume | Best editor layout in the field: form on the left, live page on the right, switch template without losing content. | Dashboard is a file list. Job tracking is bolted on (review). Users often complain about trial billing, which damages trust. |
| **Enhancv** | Documents grid with thumbnails (reviews) | Make the resume look good | Strong visual templates, content suggestions per bullet. | An independent test found its job-match score went *up* after deleting most of the resume. Feedback without proof. |
| **Rezi** | Resume list with an ATS score per resume (reviews) | Raise the ATS score | Focused on one promise (pass the ATS). | Score-chasing. Generic SaaS look. |
| **FlowCV** | Your resume plus design controls (reviews) | Design control | Fine control over layout and type, fast editor. | No guidance at all: it never tells you if you fit. |

## 3. What the good ones share

1. **One obvious first action.** Jobscan's "scan" and Teal's "save a job". You never wonder where to start.
2. **The job is the unit, not the file.** Teal groups everything under the job you want; file-first products (Resume.io, Enhancv) feel like folders.
3. **Progress you can see:** stages, latest activity, and what changed since last time.
4. **The CV is always visible as a page,** as a thumbnail or a live preview. People trust what they can see.
5. **Ordered by importance.** Jobscan's report starts with what blocks you most.
6. **Quiet chrome:** a left sidebar, a white canvas, one accent colour, real tables where data is a list.

## 4. The shared weakness, and our opening

Every one of them sells a **score without proof**: a match rate, an ATS score or a resume score. Users learn to chase the number with keywords, and tests show the numbers can be wrong.

CVision's engine already does what none of them do:
- Every claimed match quotes a real line from the CV, and the code checks it.
- The verdict is a rule, not a mood.
- It never invents skills.

The dashboard has to put **that** at the centre: what to do next, backed by evidence.

## 5. Honest critique of our current overview

You're right that it isn't good enough. Specifically:

- **No clear next step.** The big sentence describes the past ("you've checked four jobs") but doesn't say what to do now.
- **The skill field gets the best spot,** but it's an insight, not the main job. A word cloud also reads as decoration. A ranked list with numbers is more professional and more useful.
- **The paste box is a dead end.** It skips choosing which CV to check, so the user still lands on a second form.
- **There is no progress per job.** You can't mark that you applied or got an interview, so it can't work as a tracker.
- **Weak hierarchy.** The serif sentence, the type cloud and the cards all compete. Nothing leads.
- **Checks aren't actionable from the list.** "Not yet" doesn't say what to do (learn Kubernetes, or sharpen two lines).

## 6. Draft: the new overview

**Idea: a job workspace.** It opens on *what to do next*, then *your jobs*, with your CV always visible. Professional structure (Teal, Jobscan), evidence as the difference (only CVision).

### Desktop (1280 px)

```
┌───────────┬──────────────────────────────────────────────────────────────────────┐
│ CVision   │ Overview                                   [ Search ]  [+ Check a job]│
│           ├──────────────────────────────────────────────────────────────────────┤
│ Overview  │ Good evening, Jordan                                                 │
│ Jobs      │                                                                      │
│ CVs       │ ┌─ Next step ──────────────────────────────────────────────────────┐ │
│ Learn     │ │ (send)  Your CV answers every must-have for Frontend Engineer at   │ │
│           │ │         Lumen Health.                     [Download CV] [Applied] │ │
│           │ │ ──────────────────────────────────────────────────────────────── │ │
│           │ │ (edit)  Sharpen 1 line for Senior Frontend Developer   [Sharpen]  │ │
│           │ │ (book)  Kubernetes is missing in 3 of 4 jobs      [See the plan]  │ │
│           │ └──────────────────────────────────────────────────────────────────┘ │
│           │                                                                      │
│           │ Your jobs   [All 4] [Ready 1] [Sharpen 1] [Learn 2]        Sort: Recent│
│           │ ┌──────────────────────────────────────────────────────────────────┐ │
│           │ │ Role / company         Answer         Must-haves   Stage    Date │ │
│           │ │ Frontend Engineer      (send) Apply   3 of 3       Checked   19 D│ │
│           │ │ Lumen Health                                       ▾             │ │
│           │ │ Senior Frontend Dev    (edit) Sharpen 3 of 4       CV ready  17 D│ │
│           │ │ Full-stack Engineer    (book) Learn   2 of 4  Missing: Kubernetes│ │
│           │ └──────────────────────────────────────────────────────────────────┘ │
│           │                                                                      │
│           │ ┌─ Your base CV ──────────────┐ ┌─ Skills to learn ────────────────┐ │
│ Jordan E. │ │ [page]  Jordan_Ellis_CV.pdf │ │ Kubernetes   asked by 3 of 4 jobs │ │
│ Settings  │ │ [thumb] Used in 4 checks    │ │ Node.js      asked by 1 of 4 jobs │ │
│           │ │         [Replace] [Edit]    │ │ Terraform    asked by 1 of 4 jobs │ │
│           │ └─────────────────────────────┘ └───────────────────────────────────┘ │
└───────────┴──────────────────────────────────────────────────────────────────────┘
```

### Phone (375 px)

```
┌─────────────────────────┐
│ ☰  Overview       [+]   │
│ Good evening, Jordan    │
│ ┌ Next step ──────────┐ │
│ │ (send) CV ready for │ │
│ │ Frontend Engineer   │ │
│ │ [Download CV]       │ │
│ └─────────────────────┘ │
│ (edit) Sharpen 1 line  ›│
│ (book) Learn Kubernetes›│
│                         │
│ Your jobs  [All][Ready]…│
│ ┌─────────────────────┐ │
│ │ Frontend Engineer   │ │
│ │ Lumen Health        │ │
│ │ (send) Apply  3 of 3│ │
│ └─────────────────────┘ │
│ …                       │
│ Base CV · Skills to learn│
└─────────────────────────┘
```

### First visit (no checks yet)

The next-step panel becomes a three-step start. Each step gets a check icon when done (no progress bars):

1. **Add your CV.** Upload a PDF or Word file, once. It becomes your base CV.
2. **Paste a job you want.**
3. **Read your answer.** See each requirement with the line from your CV that proves it.

The jobs table shows one sample row, greyed out and labelled "Example".

### How each part works

- **Next step.** At most 3 actions, picked by rule, in this order:
  1. A job that's ready to apply and not yet marked applied.
  2. A job to sharpen.
  3. The most common missing must-have.

  Each one has one button. This is the screen's main job.
- **Your jobs.** A real table, because the data is a list:
  - Filter by answer and sort by date.
  - Stage is a small menu: Checked, CV ready, Applied, Interview, Offer, Closed.
  - The whole row opens the check.
  - The must-haves column shows proof as a count ("3 of 4"), never a bare score.
- **Base CV.** The CV every check uses, as a real page thumbnail. Replacing it offers to re-check saved jobs (that's Sprint 4's "re-check").
- **Skills to learn.** The type cloud becomes a ranked list with counts. Each row links to its learning plan (Sprint 4).
- **Check a job (top-right button).** Opens one form: paste the job; the base CV is already chosen. One step, not two.

### Visual rules

- Paper-white canvas with the desk-grey sidebar. Ink text, blue only for actions and "met".
- Schibsted Grotesk for everything in the app. Newsreader only for quotes from the CV, because those are the CV's own words.
- Icons for the three answers (send, edit, book) appear in exactly one place per row. No bars, dashes, charts or score gauges.
- One motion moment: when you mark a stage, the row's stage updates in place and the next-step panel reshuffles.
- Contrast AA in both themes, every control reachable by keyboard, 44 px touch targets on phone.

## 7. Strengths and weaknesses of this draft

**What we take from the leaders and improve:**

| From | We keep | We improve |
|---|---|---|
| Teal | The job as the unit, with stages | Every match has proof; no three-products-in-one confusion |
| Jobscan | One obvious action, ordered by importance | Proof and verdict instead of a keyword percentage |
| Resume.io | The CV always visible as a page | The page is tied to the jobs it was checked against |
| Kickresume | Everything one click away | Shows your progress, not a menu of tools |

**Remaining weaknesses (target: about 1 out of 10):**

1. **There's no job search or Chrome extension, so jobs are pasted by hand.** This is deliberate for now: pasting keeps us focused. Small.
2. **The stage menu needs a new field on each check** (backend, about half a day). It's planned, not a design flaw.
3. **With one check, "Next step" has only one item.** It can feel thin, so it falls back to "Check another job". Small.

Nothing in the draft asks the user to trust a number they can't verify. That's the weakness every competitor has, and we don't.

## 8. What building it involves (when approved)

- Backend:
  - A `stage` field and a `PATCH /api/analysis/{id}/stage` endpoint.
  - A "base CV" flag on resumes.
  - A next-steps rule, computed in code.
- Frontend:
  - Rebuild the Overview page.
  - Add a Jobs route (the full table) and a slim "Check a job" form.

## Sources

- Teal: https://www.tealhq.com/how-it-works, https://jobright.ai/blog/teal-review-2025-walkthrough-alternatives-and-faqs/, https://enhancv.com/blog/teal-review/
- Jobscan: https://www.jobscan.co/jobscan-tutorial, https://jobright.ai/blog/jobscan-review-2026-walkthrough-features-and-alternatives/
- Kickresume: https://www.kickresume.com/en/help-center/resume/
- Resume.io: https://help.resume.io/en/articles/3785920, https://enhancv.com/blog/resume-io-review/
- Enhancv: https://www.beamjobs.com/resume-help/beamjobs-vs-enhancv, https://enhancv.com/resume-checker/
- Rezi and FlowCV: https://www.visualcv.com/blog/kickresume-vs-rezi/, https://toolquestor.com/vs/rezi-vs-flowcv
