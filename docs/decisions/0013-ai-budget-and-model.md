# 0013: A monthly AI cap, and a new model

- **Status:** Accepted. The new model still needs a live test with a real key.
- **Date:** 2026-12-24

## Context
Every check costs money, and sign-up is open. OpenAI also [switches off `gpt-4o-mini` on 14 January 2027](https://developers.openai.com/api/docs/deprecations), which would have stopped every check.

## Decision
- **Reserve first, settle after.** Before a call we set aside the most it can cost, then replace that with the real cost. Checking the total only afterwards would let a burst of requests go far over.
- **$10 a month by default** (`AI_MONTHLY_BUDGET_USD`). When it's reached, new AI calls get a clear message and everything else keeps working.
- **30 AI calls per person per day**, so one person can't use up everyone's month.
- **`gpt-6-luna`**, the replacement OpenAI names, at $0.10 / $0.50 per million tokens, with reasoning off so it accepts temperature 0. If a model refuses one of our settings, we drop that setting and ask again.
- **No automatic retries**, because each one can be billed.

## Consequences
- Changing the model means changing its prices in the environment too.
- A timed-out call keeps its reserved cost, so the count can be slightly high, never low.
- Results may differ from the old model's. Compare a few real checks before launch.
