"""Sprint 4: honesty guard, learning plans, progress. Run: python -m pytest tests -q"""

import pytest
from pydantic import ValidationError

from app.services.honesty import guard_cv, mentions, verify_changes
from app.services.learning import LearnPlan, keep_asked, progress

CV_TEXT = "Built a booking app in React. Moved the codebase to TypeScript. Wrote tests with Jest."
REQS = [
    {"skill": "React", "status": "met", "importance": "must"},
    {"skill": "Kubernetes", "status": "missing", "importance": "must"},
    {"skill": "Java", "status": "missing", "importance": "nice"},
]


def cv(**over):
    base = {"summary": "", "skills": [], "experience": [], "projects": []}
    base.update(over)
    return base


def test_whole_words_only():
    assert mentions("React", "built in react.")
    assert not mentions("Java", "JavaScript developer")


def test_invented_skills_are_removed_from_the_list():
    clean, report = guard_cv(cv(skills=["React", "Kubernetes", "TypeScript", "Go"]), CV_TEXT, REQS)
    assert clean["skills"] == ["React", "TypeScript"]
    assert report["removed_skills"] == ["Kubernetes", "Go"]


def test_sentences_claiming_a_missing_skill_are_dropped():
    exp = [{"description": "Built a booking app in React.\nRan Kubernetes clusters in production.\nWrote tests with Jest."}]
    clean, report = guard_cv(cv(summary="React developer. Kubernetes expert.", experience=exp), CV_TEXT, REQS)
    assert clean["summary"] == "React developer."
    assert clean["experience"][0]["description"] == "Built a booking app in React.\nWrote tests with Jest."
    assert {r["skill"] for r in report["removed_sentences"]} == {"Kubernetes"}


def test_project_technologies_are_guarded():
    clean, report = guard_cv(cv(projects=[{"description": "", "technologies": ["React", "Kubernetes"]}]), CV_TEXT, REQS)
    assert clean["projects"][0]["technologies"] == ["React"]


def test_missing_skill_that_is_in_the_cv_is_not_banned():
    # The check may miss a skill the CV does mention; the guard must not punish real experience.
    reqs = [{"skill": "Jest", "status": "missing", "importance": "must"}]
    clean, report = guard_cv(cv(summary="Tested with Jest."), CV_TEXT, reqs)
    assert clean["summary"] == "Tested with Jest." and not report["removed_sentences"]


def test_changes_need_real_before_text_and_honest_after_text():
    changes = [
        {"section": "Experience", "before": "Built a booking app in React.", "after": "Shipped a React booking app.", "reason": "React"},
        {"section": "Experience", "before": "Led a team of 40.", "after": "Led a big team.", "reason": "Leadership"},
        {"section": "Summary", "before": "", "after": "React and Kubernetes engineer.", "reason": "Fit"},
        {"section": "Skills", "before": "", "after": "React first.", "reason": "Order"},
    ]
    kept = verify_changes(changes, CV_TEXT, ["Kubernetes"])
    assert [c["after"] for c in kept] == ["Shipped a React booking app.", "React first."]


def plan_item(skill, **over):
    item = {"skill": skill, "what": "w", "why": "y", "steps": [{"type": "project", "text": "Build one"}], "hours": 20, "proof": "p"}
    item.update(over)
    return item


def test_plan_keeps_only_asked_skills_in_order():
    plan = LearnPlan.model_validate({"plan": [plan_item("Terraform"), plan_item("Underwater basket weaving"), plan_item("kubernetes")]})
    assert [i["skill"] for i in keep_asked(plan, ["Kubernetes", "Terraform"])] == ["kubernetes", "Terraform"]


def test_plan_schema_rejects_junk():
    with pytest.raises(ValidationError):
        LearnPlan.model_validate({"plan": [plan_item("X", steps=[{"type": "vibes", "text": "x"}])]})
    assert LearnPlan.model_validate({"plan": [plan_item("X", hours="12.6")]}).plan[0].hours == 13


def test_progress_between_checks():
    before = [{"skill": "React", "status": "partial", "importance": "must"}, {"skill": "AWS", "status": "missing", "importance": "must"},
              {"skill": "Go", "status": "met", "importance": "nice"}]
    after = [{"skill": "React", "status": "met", "importance": "must"}, {"skill": "AWS", "status": "missing", "importance": "must"},
             {"skill": "Go", "status": "partial", "importance": "nice"}]
    p = progress(before, after)
    assert p["improved"] == [{"skill": "React", "from": "partial", "to": "met", "importance": "must"}]
    assert p["worse"][0]["skill"] == "Go" and p["still_missing"] == ["AWS"]


def test_inflated_claims_are_dropped_unless_the_cv_uses_the_word():
    clean, report = guard_cv(cv(summary="React developer. Seasoned TypeScript expert."), CV_TEXT, REQS)
    assert clean["summary"] == "React developer."
    assert report["removed_sentences"][0]["skill"] in ("expert", "seasoned")
    own_words = CV_TEXT + " Recognised as the team's accessibility expert."
    clean, _ = guard_cv(cv(summary="Accessibility expert."), own_words, REQS)
    assert clean["summary"] == "Accessibility expert."
    assert verify_changes([{"section": "Summary", "before": "", "after": "World-class React engineer.", "reason": "x"}], CV_TEXT) == []
