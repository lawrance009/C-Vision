"""The monthly AI cap, the per-person limit, and what happens when OpenAI says no."""

from types import SimpleNamespace

import httpx
import mongomock
import openai
import pytest

import app.database as database
import app.routers.analysis as analysis
from app.services import ai_budget, ai_service
from app.services.rate_limit import Limit
from tests.test_analyze_api import client, fake_ai  # noqa: F401

REQUEST = httpx.Request("POST", "https://api.openai.com/v1/chat/completions")


@pytest.fixture()
def db(monkeypatch):
    db = mongomock.MongoClient()["cvision_test"]
    monkeypatch.setattr(database, "_database", db)
    monkeypatch.setenv("OPENAI_API_KEY", "test-key")
    for name in ("AI_MONTHLY_BUDGET_USD", "AI_PRICE_INPUT", "AI_PRICE_OUTPUT"):
        monkeypatch.delenv(name, raising=False)
    return db


@pytest.fixture()
def openai_says(monkeypatch):
    """Queue replies (or errors) and record what we sent."""
    sent = []

    def script(*replies):
        queue = list(replies)

        def create(**kwargs):
            sent.append(kwargs)
            reply = queue.pop(0)
            if isinstance(reply, Exception):
                raise reply
            return reply

        fake = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
        monkeypatch.setattr(ai_service, "client", fake)
        return sent

    return script


def answer(content='{"plan": []}', tokens=(1000, 200)):
    usage = SimpleNamespace(prompt_tokens=tokens[0], completion_tokens=tokens[1])
    return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=content))], usage=usage)


def spent(db):
    doc = db["ai_usage"].find_one()
    return doc["micro_usd"] if doc else 0


def ask():
    return ai_service.create_learning_plan("Needs Go", ["Go"])


def test_the_real_cost_replaces_the_reservation(db, openai_says):
    openai_says(answer(tokens=(1000, 200)))
    ask()
    assert spent(db) == 1000 * 0.10 + 200 * 0.50  # millionths of a dollar


def test_no_call_is_made_once_the_month_is_spent(db, openai_says, monkeypatch):
    sent = openai_says(answer())
    monkeypatch.setenv("AI_MONTHLY_BUDGET_USD", "0.0001")
    with pytest.raises(ai_service.AIServiceError) as e:
        ask()
    assert e.value.status == 503 and "this month" in str(e.value)
    assert sent == [] and spent(db) == 0


def test_requests_in_flight_count_towards_the_cap(db, monkeypatch):
    one_call = ai_budget.cost_micro(500, 1000)
    monkeypatch.setenv("AI_MONTHLY_BUDGET_USD", str(one_call * 2.5 / 1_000_000))
    ai_budget.reserve(1000, 1000)
    ai_budget.reserve(1000, 1000)
    with pytest.raises(ai_budget.BudgetReached):
        ai_budget.reserve(1000, 1000)
    assert spent(db) == 2 * one_call


def test_refused_requests_are_free_but_timeouts_count(db, openai_says):
    bad_key = openai.AuthenticationError("bad key", response=httpx.Response(401, request=REQUEST), body=None)
    openai_says(bad_key, openai.APIConnectionError(request=REQUEST), openai.APITimeoutError(request=REQUEST))
    for _ in range(2):
        with pytest.raises(ai_service.AIServiceError):
            ask()
    assert spent(db) == 0
    with pytest.raises(ai_service.AIServiceError):
        ask()
    assert spent(db) > 0


def test_an_unusable_answer_was_still_paid_for(db, openai_says):
    openai_says(answer(content="not json"))
    with pytest.raises(ai_service.AIServiceError):
        ask()
    assert spent(db) == 200


def test_a_setting_the_model_refuses_is_dropped(db, openai_says):
    refused = openai.BadRequestError(
        "Unsupported value", response=httpx.Response(400, request=REQUEST), body={"param": "temperature"}
    )
    sent = openai_says(refused, answer())
    assert ask() == {"plan": []}
    assert "temperature" in sent[0] and "temperature" not in sent[1] and sent[1]["seed"] == 7


@pytest.mark.parametrize("key", ["", "your_key_here"])
def test_the_placeholder_key_is_not_a_key(db, monkeypatch, key):
    monkeypatch.setenv("OPENAI_API_KEY", key)
    with pytest.raises(ai_service.AIServiceError, match="isn't configured"):
        ask()


def test_one_person_has_a_daily_limit(client, monkeypatch):  # noqa: F811
    c, rid, _ = client
    monkeypatch.setattr(analysis, "AI_PER_USER", Limit("ai-user", hits=1, seconds=86400))
    monkeypatch.setattr(analysis, "match_cv_to_job", fake_ai({"requirements": [
        {"requirement": "React", "skill": "React", "importance": "must", "status": "missing"}]}))
    data = {"resume_id": rid, "job_description_text": "React required."}
    assert c.post("/api/analysis/analyze", data=data).status_code == 200
    r = c.post("/api/analysis/analyze", data=data)
    assert r.status_code == 429 and "tomorrow" in r.json()["detail"] and int(r.headers["Retry-After"]) > 0
