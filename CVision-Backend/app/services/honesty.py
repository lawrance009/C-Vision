"""
The no-made-up-skills guarantee, enforced in code.

The optimizer prompt asks the AI not to invent anything, but a prompt is
not a guarantee. After the AI writes a tailored CV, this module:

1. drops any listed skill that doesn't appear in the original CV text;
2. drops any sentence that mentions a skill the check found missing,
   when that skill isn't in the original CV;
3. keeps only "what changed" notes whose "before" text really is in the CV.

Everything it removes is reported, so the user can see the guard at work.
"""

from __future__ import annotations

import copy
import re
from typing import Dict, List, Tuple

from app.services.matching import evidence_in_cv, normalize

TEXT_FIELDS = ("description",)

# Words that inflate a claim. A sentence using one is dropped unless the
# original CV already uses it: "Kubernetes expert" from one side project is
# not an honest summary.
INFLATED = (
    "expert", "experts", "expertise", "seasoned", "world class", "world-class", "guru", "ninja",
    "rockstar", "master", "mastery", "thought leader", "visionary", "extensive", "unparalleled",
)
MAX_CHANGES = 12


def mentions(term: str, text: str) -> bool:
    """Whole-word, case- and punctuation-insensitive: 'Java' doesn't match 'JavaScript'."""
    t = normalize(term)
    return bool(t) and f" {t} " in f" {normalize(text)} "


def _split_sentences(text: str) -> List[str]:
    parts = []
    for line in (text or "").split("\n"):
        parts.extend(s for s in re.split(r"(?<=[.!?])\s+", line) if s.strip())
        parts.append("\n")
    return parts[:-1] if parts else []


def _strip(text: str, banned: List[str], section: str, removed: List[Dict]) -> str:
    kept = []
    for s in _split_sentences(text):
        if s == "\n":
            kept.append("\n")
            continue
        hit = next((b for b in banned if mentions(b, s)), None)
        if hit:
            removed.append({"section": section, "text": s.strip(), "skill": hit})
        else:
            kept.append(s)
    out = " ".join(kept).replace(" \n ", "\n").replace("\n ", "\n").replace(" \n", "\n")
    return re.sub(r"\n{2,}", "\n", out).strip()


def guard_cv(cv: Dict, cv_text: str, requirements: List[Dict]) -> Tuple[Dict, Dict]:
    """Return (clean CV data, report of what was removed)."""
    cv = copy.deepcopy(cv)
    report = {"removed_skills": [], "removed_sentences": []}

    # 1. Skills list: only what the original CV contains.
    kept = []
    for skill in cv.get("skills", []):
        (kept if mentions(skill, cv_text) else report["removed_skills"]).append(skill)
    cv["skills"] = kept

    # 2. Sentences that claim a missing skill the CV doesn't have.
    banned = banned_skills(cv_text, requirements) + [w for w in INFLATED if not mentions(w, cv_text)]
    if banned:
        removed = report["removed_sentences"]
        cv["summary"] = _strip(cv.get("summary", ""), banned, "summary", removed)
        for section in ("experience", "projects"):
            for item in cv.get(section, []):
                for field in TEXT_FIELDS:
                    if isinstance(item.get(field), str):
                        item[field] = _strip(item[field], banned, section, removed)
                if section == "projects" and isinstance(item.get("technologies"), list):
                    techs = []
                    for t in item["technologies"]:
                        if any(mentions(b, t) for b in banned):
                            removed.append({"section": "projects", "text": t, "skill": t})
                        else:
                            techs.append(t)
                    item["technologies"] = techs
    for r in report["removed_sentences"]:
        r["reason"] = "inflated" if r["skill"] in INFLATED else "missing_skill"
    return cv, report


def banned_skills(cv_text: str, requirements: List[Dict]) -> List[str]:
    """Missing must-haves and nice-to-haves that the original CV really doesn't mention."""
    return [
        r["skill"] for r in requirements
        if r.get("status") == "missing" and r.get("skill") and not mentions(r["skill"], cv_text)
    ]


def verify_changes(changes, cv_text: str, banned: List[str] = ()) -> List[Dict]:
    """Keep 'what changed' notes that are well formed, whose 'before' is real CV text,
    and whose 'after' doesn't claim a skill the CV lacks."""
    out = []
    if not isinstance(changes, list):
        return out
    for c in changes:
        if not isinstance(c, dict):
            continue
        before = " ".join(str(c.get("before") or "").split())[:600]
        after = " ".join(str(c.get("after") or "").split())[:600]
        reason = " ".join(str(c.get("reason") or "").split())[:300]
        section = " ".join(str(c.get("section") or "").split())[:40] or "CV"
        if not after or not reason or before == after:
            continue
        if before and not evidence_in_cv(before, cv_text):
            continue
        if any(mentions(b, after) for b in list(banned) + [w for w in INFLATED if not mentions(w, cv_text)]):
            continue
        out.append({"section": section, "before": before, "after": after, "reason": reason})
        if len(out) == MAX_CHANGES:
            break
    return out
