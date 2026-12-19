"""
Matching engine v2: the rules that turn an AI reading into a verdict.

The AI's job is narrow: list the job's requirements and quote the CV line
that proves each one. Everything that decides the outcome lives here, in
plain code, so it is explainable, testable and gives the same answer for
the same input:

1. Evidence check: a "met" or "partial" only counts if its quote really
   appears in the CV. Otherwise it becomes "missing" (unverified).
2. Score: calculated from the checklist, not asked of the AI.
3. Verdict: fixed rules (see `decide_verdict`).
"""

from __future__ import annotations

import re
import unicodedata
from difflib import SequenceMatcher
from typing import List, Literal

from pydantic import BaseModel, Field, field_validator

Importance = Literal["must", "nice"]
Status = Literal["met", "partial", "missing"]

# Weights for the score. A must-have counts twice as much as a nice-to-have;
# a partial match earns half the credit of a full one.
WEIGHT = {"must": 2.0, "nice": 1.0}
CREDIT = {"met": 1.0, "partial": 0.5, "missing": 0.0}

APPLY_MIN_SCORE = 75


# ---------------------------------------------------------------------------
# What the AI must return. Anything else is rejected, never guessed at.
# ---------------------------------------------------------------------------
class AIRequirement(BaseModel):
    requirement: str = Field(min_length=1, max_length=240)
    skill: str = Field(min_length=1, max_length=80)
    importance: Importance
    status: Status
    evidence: str = Field(default="", max_length=600)
    note: str = Field(default="", max_length=400)

    @field_validator("importance", mode="before")
    @classmethod
    def _importance(cls, v):
        v = str(v or "").strip().lower()
        if v in ("must", "must_have", "must-have", "required", "requirement"):
            return "must"
        if v in ("nice", "nice_to_have", "nice-to-have", "preferred", "bonus", "optional"):
            return "nice"
        return v

    @field_validator("status", mode="before")
    @classmethod
    def _status(cls, v):
        return str(v or "").strip().lower()

    @field_validator("requirement", "skill", "evidence", "note", mode="before")
    @classmethod
    def _text(cls, v):
        return " ".join(str(v or "").split())


class AIMatch(BaseModel):
    job_title: str = Field(default="", max_length=200)
    company: str = Field(default="", max_length=200)
    requirements: List[AIRequirement] = Field(min_length=1, max_length=25)
    summary: str = Field(default="", max_length=1200)
    recommendations: List[str] = Field(default_factory=list, max_length=10)

    @field_validator("recommendations", mode="before")
    @classmethod
    def _recs(cls, v):
        if not isinstance(v, list):
            return []
        return [" ".join(str(x).split())[:400] for x in v if str(x or "").strip()][:10]


# ---------------------------------------------------------------------------
# Evidence check
# ---------------------------------------------------------------------------
_QUOTES = str.maketrans({"\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"', "\u2013": "-", "\u2014": "-", "\u2022": " "})


def normalize(text: str) -> str:
    """Lowercase, unify quotes/dashes, drop accents, collapse whitespace."""
    text = unicodedata.normalize("NFKD", text or "").translate(_QUOTES)
    text = "".join(c for c in text if not unicodedata.combining(c))
    text = re.sub(r"[^\w%+#\s]", " ", text.lower())
    return " ".join(text.split())


def evidence_in_cv(evidence: str, cv_text: str) -> bool:
    """
    True when the quoted evidence is really in the CV.
    Exact match after normalizing, or a near-exact one (PDF extraction can
    break lines and drop characters): one contiguous block covering 85% of
    the quote.
    """
    ev = normalize(evidence)
    if len(ev) < 4:
        return False
    cv = normalize(cv_text)
    if ev in cv:
        return True
    m = SequenceMatcher(None, cv, ev, autojunk=False).find_longest_match(0, len(cv), 0, len(ev))
    return m.size >= 0.85 * len(ev)


# ---------------------------------------------------------------------------
# Checklist, score and verdict
# ---------------------------------------------------------------------------
def verify_requirements(match: AIMatch, cv_text: str) -> List[dict]:
    """Apply the evidence check and return plain dicts for storage."""
    out = []
    seen = set()
    for r in match.requirements:
        key = (r.skill.lower(), r.requirement.lower())
        if key in seen:
            continue
        seen.add(key)
        status, note, verified = r.status, r.note, True
        if status in ("met", "partial"):
            if not r.evidence or not evidence_in_cv(r.evidence, cv_text):
                status, verified = "missing", False
                note = "We couldn't find a line in your CV that shows this."
        out.append(
            {
                "requirement": r.requirement,
                "skill": r.skill,
                "importance": r.importance,
                "status": status,
                "evidence": r.evidence if status != "missing" else "",
                "note": note,
                "verified": verified,
            }
        )
    return out


def score_breakdown(reqs: List[dict]) -> dict:
    def count(imp, st):
        return sum(1 for r in reqs if r["importance"] == imp and r["status"] == st)

    total = sum(WEIGHT[r["importance"]] for r in reqs)
    earned = sum(WEIGHT[r["importance"]] * CREDIT[r["status"]] for r in reqs)
    return {
        "score": round(100 * earned / total) if total else 0,
        "must": {"total": sum(1 for r in reqs if r["importance"] == "must"), "met": count("must", "met"), "partial": count("must", "partial"), "missing": count("must", "missing")},
        "nice": {"total": sum(1 for r in reqs if r["importance"] == "nice"), "met": count("nice", "met"), "partial": count("nice", "partial"), "missing": count("nice", "missing")},
    }


def decide_verdict(breakdown: dict) -> str:
    """
    The three answers, as rules:
    - learn:   any must-have is missing. You can't word your way around a gap.
    - apply:   every must-have fully met, and the score is 75 or more.
    - sharpen: everything else. The evidence is there but thin or buried.
    """
    must = breakdown["must"]
    if must["missing"] > 0:
        return "learn"
    if must["partial"] == 0 and breakdown["score"] >= APPLY_MIN_SCORE:
        return "apply"
    return "sharpen"


def build_result(match: AIMatch, cv_text: str) -> dict:
    """Everything the API stores and returns for one check."""
    reqs = verify_requirements(match, cv_text)
    breakdown = score_breakdown(reqs)
    verdict = decide_verdict(breakdown)

    def line(r):
        return f"{r['requirement']}: \u201c{r['evidence']}\u201d" if r["evidence"] else r["requirement"]

    return {
        "verdict": verdict,
        "fit_score": float(breakdown["score"]),
        "score_breakdown": breakdown,
        "requirements": reqs,
        "gaps": [r["skill"] for r in reqs if r["importance"] == "must" and r["status"] == "missing"],
        # Older fields, derived from the checklist so existing screens keep working.
        "strengths": [line(r) for r in reqs if r["status"] == "met"],
        "weaknesses": [
            (f"{r['requirement']} (only partly shown)" if r["status"] == "partial" else f"{r['requirement']} (not in your CV)")
            for r in reqs
            if r["status"] != "met"
        ],
        "missing_keywords": [r["skill"] for r in reqs if r["status"] == "missing"],
        "recommendations": match.recommendations,
        "detailed_analysis": {"summary": match.summary} if match.summary else {},
        "semantic_analysis": {},
        "detected_job_title": match.job_title,
        "detected_company": match.company,
    }
