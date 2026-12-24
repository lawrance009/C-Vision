"""
Explainable AI: the explanation must be faithful to the decision.

The key property: every "what would change the verdict" path, when actually applied
to the checklist and run through the real rules, lands exactly where it says.
"""

import random
from datetime import datetime

import pytest

import app.routers.analysis as analysis
from app.services.matching import APPLY_MIN_SCORE, decide_verdict, explain, score_breakdown
from tests.test_analyze_api import UID, client, fake_ai  # noqa: F401  (fixture)


def req(skill, importance="must", status="met"):
    return {"requirement": f"{skill} experience", "skill": skill, "importance": importance, "status": status, "evidence": "", "note": "", "verified": True}


def decide(reqs):
    b = score_breakdown(reqs)
    return decide_verdict(b), b["score"]


def apply_steps(reqs, steps):
    out = [dict(r) for r in reqs]
    for s in steps:
        r = next(r for r in out if r["skill"] == s["skill"] and r["requirement"] == s["requirement"])
        assert r["status"] == s["from"]
        r["status"] = s["to"]
    return out


def random_checklist(rng):
    n = rng.randint(1, 12)
    return [req(f"skill{i}", rng.choice(["must", "nice"]), rng.choice(["met", "partial", "missing"])) for i in range(n)]


def test_score_math_adds_up_to_the_score():
    reqs = [req("React"), req("TypeScript", status="partial"), req("Kubernetes", status="missing"), req("Figma", "nice")]
    ex = explain(reqs)
    assert ex["possible"] == 2 + 2 + 2 + 1
    assert ex["earned"] == 2 + 1 + 0 + 1
    assert ex["score"] == round(100 * ex["earned"] / ex["possible"]) == score_breakdown(reqs)["score"]
    assert [p["earned"] for p in ex["points"]] == [2, 1, 0, 1]
    # Fully showing Kubernetes would add 2 of 7 points: 29 score points
    assert ex["points"][2]["gain"] == 29


@pytest.mark.parametrize(
    "reqs, rule, skills",
    [
        ([req("React"), req("Kubernetes", status="missing")], "must_missing", ["Kubernetes"]),
        ([req("React"), req("TypeScript", status="partial")], "must_partial", ["TypeScript"]),
        ([req("React"), req("A", "nice", "missing"), req("B", "nice", "missing")], "below_bar", []),
        ([req("React"), req("Figma", "nice")], "clear", []),
    ],
)
def test_names_the_rule_that_decided(reqs, rule, skills):
    ex = explain(reqs)
    assert ex["rule"]["id"] == rule and ex["rule"]["skills"] == skills


def test_learn_shows_the_way_to_sharpen_and_apply():
    reqs = [req("React"), req("Kubernetes", status="missing"), req("Docker", status="missing"), req("Figma", "nice", "missing")]
    ex = explain(reqs)
    targets = [p["verdict"] for p in ex["paths"]]
    assert targets == ["sharpen", "apply"]
    sharpen = ex["paths"][0]
    # Minimal: only the two missing must-haves, shown at least partly
    assert [(s["skill"], s["to"]) for s in sharpen["steps"]] == [("Kubernetes", "partial"), ("Docker", "partial")]


def test_apply_has_no_paths():
    assert explain([req("React"), req("Figma", "nice")])["paths"] == []


def test_paths_are_faithful_to_the_real_rules():
    """Hundreds of random checklists: every promised outcome is what the rules actually give."""
    rng = random.Random(42)
    for _ in range(500):
        reqs = random_checklist(rng)
        verdict, score = decide(reqs)
        ex = explain(reqs)
        assert ex["score"] == score
        for path in ex["paths"]:
            after = apply_steps(reqs, path["steps"])
            assert decide(after) == (path["verdict"], path["score"])
            # Gains add up along the path
            assert score + sum(s["gain"] for s in path["steps"]) == path["score"]
        if verdict != "apply":
            assert ex["paths"] and ex["paths"][-1]["verdict"] == "apply"
            assert ex["paths"][-1]["score"] >= APPLY_MIN_SCORE


def test_results_endpoint_explains_old_and_new_checks(client):  # noqa: F811
    c, rid, db = client
    old = db["analyses"].insert_one({
        "user_id": UID, "resume_id": rid, "fit_score": 50.0, "strengths": [], "weaknesses": [], "missing_keywords": [],
        "recommendations": [], "verdict": "learn", "engine": "v2", "status": "completed", "created_at": datetime.utcnow(),
        "requirements": [req("React"), req("Kubernetes", status="missing")],
    }).inserted_id
    body = c.get(f"/api/analysis/results/{old}").json()
    assert body["explanation"]["rule"] == {"id": "must_missing", "skills": ["Kubernetes"]}
    assert body["ai_model"] is None and body["rules_version"] == "2"


def test_new_checks_record_who_decided(client, monkeypatch):  # noqa: F811
    c, rid, db = client
    monkeypatch.setattr(analysis, "match_cv_to_job", fake_ai({
        "requirements": [{"requirement": "React", "skill": "React", "importance": "must", "status": "met", "evidence": "patient booking app in React"}],
    }))
    body = c.post("/api/analysis/analyze", data={"resume_id": rid, "job_description_text": "React required."}).json()
    assert body["ai_model"] == analysis.AI_MODEL and body["rules_version"] == "2"
    assert body["explanation"]["rule"]["id"] == "clear"
    saved = db["analyses"].find_one()
    assert saved["ai_model"] == analysis.AI_MODEL and "explanation" not in saved  # derived, never stored


def test_checks_from_older_rules_are_not_re_explained(client):  # noqa: F811
    """If the weights change, an old check's explanation would describe a decision never made."""
    c, rid, db = client
    old = db["analyses"].insert_one({
        "user_id": UID, "resume_id": rid, "fit_score": 50.0, "strengths": [], "weaknesses": [], "missing_keywords": [],
        "recommendations": [], "verdict": "learn", "rules_version": "1", "status": "completed", "created_at": datetime.utcnow(),
        "requirements": [req("React"), req("Kubernetes", status="missing")],
    }).inserted_id
    body = c.get(f"/api/analysis/results/{old}").json()
    assert body["explanation"] is None and body["rules_version"] == "1"
