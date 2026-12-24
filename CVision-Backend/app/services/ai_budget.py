"""
A monthly cap on AI spend (docs/decisions/0013-ai-budget-and-model.md).

Before each AI call we reserve the most it could cost, then replace that with the real cost
once OpenAI reports the tokens used. Reserving first is what makes it a real cap: many
requests arriving together can't all see "there's still room" and overshoot it.

One small document per month: {_id: "2026-12", micro_usd: 1234567, calls: 42}. Money is kept
in whole millionths of a dollar, so adding thousands of tiny amounts never drifts.
"""

import logging
import os
from datetime import datetime

from pymongo import ReturnDocument

from app.database import get_database

log = logging.getLogger("cvision.ai")

COLLECTION = "ai_usage"
DEFAULT_BUDGET_USD = 10.0


class BudgetReached(Exception):
    pass


def _dollars(name: str, default: float) -> float:
    raw = os.getenv(name, "").strip()
    return float(raw) if raw else default


def budget_micro() -> int:
    return round(_dollars("AI_MONTHLY_BUDGET_USD", DEFAULT_BUDGET_USD) * 1_000_000)


def cost_micro(input_tokens: int, output_tokens: int) -> int:
    """Dollars per million tokens is the same number as millionths of a dollar per token."""
    return round(input_tokens * _dollars("AI_PRICE_INPUT", 0.10) + output_tokens * _dollars("AI_PRICE_OUTPUT", 0.50))


def _add(month: str, micro: int, calls: int = 0) -> int:
    doc = get_database()[COLLECTION].find_one_and_update(
        {"_id": month}, {"$inc": {"micro_usd": micro, "calls": calls}}, upsert=True, return_document=ReturnDocument.AFTER
    )
    return doc["micro_usd"]


def reserve(prompt_chars: int, max_output_tokens: int) -> tuple[str, int]:
    """Set aside the most this call can cost, or raise BudgetReached. Pass the result to `settle`."""
    month = datetime.utcnow().strftime("%Y-%m")
    # English is about 4 characters per token. Assuming 2 leaves room for other languages.
    micro = cost_micro(prompt_chars // 2, max_output_tokens)
    total = _add(month, micro, calls=1)
    if total > budget_micro():
        _add(month, -micro, calls=-1)
        log.error("ai.budget_reached", extra={"ctx": {"month": month, "budget_micro_usd": budget_micro()}})
        raise BudgetReached()
    return month, micro


def settle(reservation: tuple[str, int], actual_micro: int) -> None:
    """Replace the reserved amount with the real one."""
    month, reserved = reservation
    if actual_micro != reserved:
        _add(month, actual_micro - reserved)
