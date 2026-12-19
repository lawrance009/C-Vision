# 0006: Never show made-up AI results

- **Status:** Accepted
- **Date:** 2026-12-19
- **Sprint:** 2 (pulled forward from Sprint 3)

## Context
When the OpenAI call failed, or no API key was set, the backend returned a hard-coded 70–75% "fit score" with generic strengths, **saved it as a completed analysis**, and showed it to the user as real. During testing we found the `.env` key was still the placeholder, so every analysis so far had been fake.

## Decision
- The AI service raises `AIServiceError` instead of returning fallback data.
- The API answers **502** with a plain message ("The AI analysis failed. Try again in a moment.") and saves nothing.
- AI output is normalized and validated before saving (the score is clamped to 0–100, lists are cleaned, and the CV data must fit the `CVData` model). A malformed AI answer therefore can't break the user's CV list later.

## Why
CVision's promise is honesty ("never adds a skill you don't have"). A fake score breaks that promise in the worst way: silently.
