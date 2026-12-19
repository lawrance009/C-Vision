"""Matching engine v2 rules. Run: python -m pytest tests -q"""

import pytest
from pydantic import ValidationError

from app.services.matching import AIMatch, build_result, decide_verdict, evidence_in_cv, score_breakdown

CV = """Jordan Ellis
Frontend Developer, Northwind Labs 2020 - now
Built a patient booking app in React, used daily by 40,000 people.
Moved the codebase to TypeScript, cutting runtime errors by a third.
Designed REST APIs that connect with the backend team.
Led an accessibility audit, fixing 120 WCAG issues."""


def req(skill, importance, status, evidence=""):
    return {"requirement": f"{skill} experience", "skill": skill, "importance": importance, "status": status, "evidence": evidence}


def match(*reqs, **extra):
    return AIMatch.model_validate({"requirements": list(reqs), **extra})


# --- evidence check ---------------------------------------------------------
def test_exact_quote_is_found():
    assert evidence_in_cv("Moved the codebase to TypeScript", CV)


def test_quote_survives_case_quotes_and_line_breaks():
    assert evidence_in_cv("built a patient booking app in\nREACT, used daily", CV)
    assert evidence_in_cv("Led an accessibility audit \u2013 fixing 120 WCAG issues", CV)


def test_invented_quote_is_rejected():
    assert not evidence_in_cv("Ran Kubernetes clusters in production for 3 years", CV)


def test_tiny_quote_is_rejected():
    assert not evidence_in_cv("a", CV)


# --- verification -----------------------------------------------------------
def test_met_without_real_evidence_becomes_missing():
    r = build_result(match(req("Kubernetes", "must", "met", "Managed Kubernetes clusters")), CV)
    item = r["requirements"][0]
    assert item["status"] == "missing" and item["verified"] is False and item["evidence"] == ""
    assert r["verdict"] == "learn" and r["gaps"] == ["Kubernetes"]


def test_duplicates_are_merged():
    r = build_result(match(req("React", "must", "met", "patient booking app in React"), req("React", "must", "met", "patient booking app in React")), CV)
    assert len(r["requirements"]) == 1


# --- score and verdict ------------------------------------------------------
def test_score_weights_must_twice_and_partial_half():
    b = score_breakdown([req("A", "must", "met"), req("B", "must", "partial"), req("C", "nice", "missing")])
    # earned 2 + 1 + 0 = 3 of 5
    assert b["score"] == 60


def test_any_missing_must_means_learn_even_with_high_score():
    reqs = [req(str(i), "must", "met") for i in range(9)] + [req("X", "must", "missing")]
    b = score_breakdown(reqs)
    assert b["score"] == 90 and decide_verdict(b) == "learn"


def test_all_musts_met_and_high_score_means_apply():
    b = score_breakdown([req("A", "must", "met"), req("B", "must", "met"), req("C", "nice", "missing")])
    assert b["score"] == 80 and decide_verdict(b) == "apply"


def test_partial_must_means_sharpen():
    b = score_breakdown([req("A", "must", "met"), req("B", "must", "partial")])
    assert decide_verdict(b) == "sharpen"


def test_same_input_same_output():
    m = match(req("React", "must", "met", "patient booking app in React"), req("GraphQL", "nice", "missing"))
    assert build_result(m, CV) == build_result(m, CV)


# --- schema -----------------------------------------------------------------
def test_importance_synonyms_are_accepted():
    m = match({"requirement": "React", "skill": "React", "importance": "Required", "status": "MET", "evidence": "x"})
    assert m.requirements[0].importance == "must" and m.requirements[0].status == "met"


@pytest.mark.parametrize("bad", [{}, {"requirements": []}, {"requirements": [{"requirement": "x", "skill": "x", "importance": "maybe", "status": "met"}]}])
def test_bad_ai_output_is_rejected(bad):
    with pytest.raises(ValidationError):
        AIMatch.model_validate(bad)
