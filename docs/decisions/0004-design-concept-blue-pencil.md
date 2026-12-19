# 0004: Design concept "the editor's blue pencil"

- **Status:** Proposed. Waiting on founder review.
- **Date:** 2026-12-19
- **Sprint:** 1

## Context
The old UI was dark navy + cyan glassmorphism, with emoji icons, stagger fade-ups on every block, fake stats and testimonials. It read as generic and AI-generated. The brief asked for minimal, clean, professional, blue and white, and a hero nobody has seen before.

## Decision
The product is about **reading a document critically**, so the visual language comes from document review:

- **White paper, navy ink, cobalt "blue pencil" marks.** A red pen is used only for what's missing.
- **Two typefaces with distinct jobs:** Schibsted Grotesk for the interface, and Newsreader (serif) for anything that *is* a document (CV sheets, previews). The UI is the desk and the serif is the paper.
- **Hero = a live demo, not a slogan graphic.** A lens reads a CV against a job description, highlights evidence, ticks requirements, circles the gap, and lands a verdict. It's the one orchestrated motion moment on the page.
- **Motion everywhere else only answers the user:** menus, drawer, accordion, toasts, page cross-fade.
- **Light and dark themes.** CV sheets stay paper-colored in both, because they represent printed documents.

## Rejected
- Keeping glassmorphism (generic, and low contrast).
- A score gauge or big-number hero (the default SaaS look).
- A handwriting font for margin notes (gimmicky, and hard to read at small sizes).

## Consequences
- All colors and spacing live as CSS variables in `src/styles/global.css`, and pages use those tokens.
- The hero demo is hand-built React + CSS, with no video, so it stays crisp and themeable.
