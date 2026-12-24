# 0011: Explainable results, built from the rules themselves

- **Status:** Accepted
- **Date:** 2026-12-21

## Context
A check already quoted the CV for every claim and decided its score and verdict in code. But the page only said so in one sentence. People couldn't see why they got a verdict, how the score added up, or what would change it.

## Options
1. **Ask the AI to explain its answer.** Easy to add, but an AI-written explanation can sound right and still not be the real reason (it isn't *faithful*).
2. **Build explanations from the same rules that made the decision.** They can't disagree with the decision, because they come from the same code.

## Decision
**Option 2.** `matching.explain()` returns:
- **the rule that fired**, e.g. a missing must-have
- **the score math**: points per requirement, totalling the score
- **counterfactual paths**: the fewest changes needed to reach Sharpen or Apply, with the score each would give
- **provenance**: the AI model that read the CV, plus `rules_version`

Explanations are rebuilt from the stored checklist every time a check is read, never stored. They're only shown when the check was decided by the current rules version.

## Consequences
- A test applies each suggested path to 500 random checklists and checks the real rules give exactly the promised verdict and score.
- Bump `RULES_VERSION` whenever the weights or rules change.
- Checks made under older rules show no explanation, rather than a wrong one.
