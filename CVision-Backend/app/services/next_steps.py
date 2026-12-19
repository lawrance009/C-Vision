"""
Overview rules: what the user should do next, and which skills to learn.

Pure functions over saved checks (as returned by /history), so they are
easy to test and give the same answer for the same data.
"""

from __future__ import annotations

from typing import Dict, List

STAGES = ["checked", "cv_ready", "applied", "interview", "offer", "closed"]
OPEN_STAGES = {"checked", "cv_ready"}       # nothing sent yet
ACTIVE_STAGES = {"checked", "cv_ready", "applied", "interview"}
MAX_STEPS = 3


def job_name(c: Dict) -> str:
    title = c.get("job_title") or "this job"
    return f"{title} at {c['company']}" if c.get("company") else title


def _must(c: Dict, status: str) -> List[str]:
    return [s["skill"] for s in c.get("skills") or [] if s.get("importance") == "must" and s.get("status") == status and s.get("skill")]


def skills_to_learn(checks: List[Dict], limit: int = 5) -> List[Dict]:
    """Missing must-haves across active jobs, most asked first."""
    active = [c for c in checks if c.get("stage", "checked") in ACTIVE_STAGES]
    counts: Dict[str, Dict] = {}
    for c in active:  # checks arrive newest first
        for skill in dict.fromkeys(_must(c, "missing")):
            key = skill.strip().lower()
            entry = counts.setdefault(key, {"skill": skill.strip(), "jobs": 0, "analysis_id": c["analysis_id"]})
            entry["jobs"] += 1
    ranked = sorted(counts.values(), key=lambda e: (-e["jobs"], e["skill"].lower()))
    return [{**e, "of": len(active)} for e in ranked[:limit]]


def next_steps(checks: List[Dict]) -> List[Dict]:
    """
    At most three actions, in this order:
    1. the newest job that's ready to apply and not yet sent
    2. the newest job to sharpen
    3. the most common missing must-have
    With checks but nothing to do, suggest checking another job.
    """
    steps: List[Dict] = []
    open_checks = [c for c in checks if c.get("stage", "checked") in OPEN_STAGES]

    ready = next((c for c in open_checks if c.get("verdict") == "apply"), None)
    if ready:
        steps.append({
            "kind": "apply",
            "analysis_id": ready["analysis_id"],
            "text": f"Your CV answers every must-have for {job_name(ready)}.",
            "action": "Mark as applied",
        })

    sharpen = next((c for c in open_checks if c.get("verdict") == "sharpen"), None)
    if sharpen:
        n = len(_must(sharpen, "partial")) or 1
        steps.append({
            "kind": "sharpen",
            "analysis_id": sharpen["analysis_id"],
            "text": f"Sharpen {n} {'line' if n == 1 else 'lines'} for {job_name(sharpen)}.",
            "action": "Sharpen",
        })

    learn = skills_to_learn(checks, limit=1)
    if learn:
        top = learn[0]
        steps.append({
            "kind": "learn",
            "analysis_id": top["analysis_id"],
            "text": (
                f"{top['skill']} is missing in {top['jobs']} of {top['of']} jobs."
                if top["of"] > 1
                else f"{top['skill']} is the must-have your CV doesn't show yet."
            ),
            "action": "See the gap",
        })

    if checks and not steps:
        steps.append({"kind": "check", "analysis_id": None, "text": "Nothing waiting on you. Check the next job you want.", "action": "Check a job"})
    return steps[:MAX_STEPS]
