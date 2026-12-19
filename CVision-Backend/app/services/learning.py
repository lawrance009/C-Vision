"""Learning plans for missing must-haves, and progress between re-checks."""

from __future__ import annotations

from typing import Dict, List, Literal

from pydantic import BaseModel, Field, field_validator

StepType = Literal["docs", "course", "project", "practice", "certification"]


def _clean(v, n):
    return " ".join(str(v or "").split())[:n]


class LearnStep(BaseModel):
    type: StepType
    text: str = Field(min_length=1, max_length=300)

    @field_validator("type", mode="before")
    @classmethod
    def _type(cls, v):
        v = str(v or "").strip().lower()
        return {"documentation": "docs", "tutorial": "docs", "cert": "certification", "build": "project"}.get(v, v)

    @field_validator("text", mode="before")
    @classmethod
    def _text(cls, v):
        return _clean(v, 300)


class LearnItem(BaseModel):
    skill: str = Field(min_length=1, max_length=80)
    what: str = Field(min_length=1, max_length=300)
    why: str = Field(min_length=1, max_length=300)
    steps: List[LearnStep] = Field(min_length=1, max_length=4)
    hours: int = Field(ge=1, le=400)
    proof: str = Field(min_length=1, max_length=300)

    @field_validator("skill", "what", "why", "proof", mode="before")
    @classmethod
    def _text(cls, v):
        return _clean(v, 300)

    @field_validator("hours", mode="before")
    @classmethod
    def _hours(cls, v):
        try:
            return max(1, min(400, round(float(v))))
        except (TypeError, ValueError):
            return v


class LearnPlan(BaseModel):
    plan: List[LearnItem] = Field(min_length=1, max_length=10)


def keep_asked(plan: LearnPlan, gaps: List[str]) -> List[Dict]:
    """Only the skills we asked about, in our order (the AI can't add its own)."""
    by_key = {i.skill.strip().lower(): i for i in plan.plan}
    return [by_key[g.strip().lower()].model_dump() for g in gaps if g.strip().lower() in by_key]


RANK = {"missing": 0, "partial": 1, "met": 2}


def progress(before: List[Dict], after: List[Dict]) -> Dict:
    """Compare two checklists for the same job by skill."""
    old = {r["skill"].strip().lower(): r for r in before if r.get("skill")}
    improved, worse, still = [], [], []
    for r in after:
        key = (r.get("skill") or "").strip().lower()
        prev = old.get(key)
        if not prev:
            continue
        a, b = RANK.get(prev.get("status"), 0), RANK.get(r.get("status"), 0)
        item = {"skill": r["skill"], "from": prev.get("status"), "to": r.get("status"), "importance": r.get("importance")}
        if b > a:
            improved.append(item)
        elif b < a:
            worse.append(item)
        elif r.get("status") == "missing" and r.get("importance") == "must":
            still.append(r["skill"])
    return {"improved": improved, "worse": worse, "still_missing": still}
