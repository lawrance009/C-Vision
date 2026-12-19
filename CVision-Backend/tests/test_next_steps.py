"""Overview rules. Run: python -m pytest tests -q"""

from app.services.next_steps import next_steps, skills_to_learn


def chk(i, verdict, stage="checked", missing=(), partial=(), title=None):
    skills = [{"skill": s, "status": "missing", "importance": "must"} for s in missing]
    skills += [{"skill": s, "status": "partial", "importance": "must"} for s in partial]
    return {"analysis_id": str(i), "verdict": verdict, "stage": stage, "skills": skills, "job_title": title or f"Job {i}", "company": None}


def test_order_is_apply_then_sharpen_then_learn():
    checks = [chk(1, "learn", missing=["Kubernetes"]), chk(2, "sharpen", partial=["Mentoring", "Testing"]), chk(3, "apply")]
    steps = next_steps(checks)
    assert [s["kind"] for s in steps] == ["apply", "sharpen", "learn"]
    assert steps[1]["text"] == "Sharpen 2 lines for Job 2."


def test_applied_jobs_drop_out_of_next_steps():
    steps = next_steps([chk(1, "apply", stage="applied")])
    assert steps == [{"kind": "check", "analysis_id": None, "text": "Nothing waiting on you. Check the next job you want.", "action": "Check a job"}]


def test_no_checks_means_no_steps():
    assert next_steps([]) == []


def test_skills_ranked_by_jobs_and_closed_jobs_ignored():
    checks = [
        chk(1, "learn", missing=["Kubernetes", "AWS"]),
        chk(2, "learn", missing=["kubernetes"]),
        chk(3, "learn", stage="closed", missing=["AWS", "Go"]),
    ]
    out = skills_to_learn(checks)
    assert out[0] == {"skill": "Kubernetes", "jobs": 2, "analysis_id": "1", "of": 2}
    assert [s["skill"] for s in out] == ["Kubernetes", "AWS"]
    assert next_steps(checks)[0]["text"] == "Kubernetes is missing in 2 of 2 jobs."
