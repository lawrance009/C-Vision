"""
One-time passcodes for passwordless sign-in.

The rules (see docs/decisions/0007-passwordless-otp.md):
- 6 digits, from `secrets` (a cryptographic random source, not `random`).
- Valid for 5 minutes.
- 3 wrong tries and the code is dead: the user must ask for a new one.
- One live code per email. Asking again replaces the old code.
- At most one new code per email every 60 seconds.
- Used once. A correct code is deleted the moment it's accepted.

The code itself is never stored. We store HMAC-SHA256(SECRET_KEY, email:code).
A plain SHA-256 of a 6-digit code is useless protection: there are only a million codes,
so anyone holding the database could try them all in under a second. With the HMAC they
would also need the server's secret key.

Every update that matters is atomic (a single MongoDB operation with a condition in its
filter), so two requests racing each other can't both get through.
"""

import hashlib
import hmac
import math
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta

from pymongo import ReturnDocument

from app.auth import SECRET_KEY
from app.database import get_database

CODE_DIGITS = 6
CODE_TTL_SECONDS = 5 * 60
MAX_ATTEMPTS = 3
RESEND_COOLDOWN_SECONDS = 60

COLLECTION = "login_codes"
_indexes_ready = False


class OtpError(Exception):
    """reason: 'wrong_code' (try again), 'too_many_attempts' or 'expired' (ask for a new code)."""

    def __init__(self, reason: str, attempts_left: int = 0):
        super().__init__(reason)
        self.reason = reason
        self.attempts_left = attempts_left


class ResendTooSoon(Exception):
    def __init__(self, retry_after: int):
        super().__init__(f"Wait {retry_after}s")
        self.retry_after = retry_after


@dataclass
class IssuedCode:
    code: str
    expires_in: int


def _collection(db=None):
    global _indexes_ready
    db = db if db is not None else get_database()
    col = db[COLLECTION]
    if not _indexes_ready:
        # MongoDB deletes expired codes by itself (its sweeper runs about once a minute,
        # so the code below still checks `expires_at` on every verify).
        col.create_index("expires_at", expireAfterSeconds=0)
        _indexes_ready = True
    return col


def _digest(email: str, code: str) -> str:
    return hmac.new(SECRET_KEY.encode(), f"{email}:{code}".encode(), hashlib.sha256).hexdigest()


def issue(email: str, *, purpose: str, full_name: str | None = None, db=None, now: datetime | None = None) -> IssuedCode:
    """Create a new code for this email, replacing any old one. Raises ResendTooSoon."""
    now = now or datetime.utcnow()
    col = _collection(db)

    existing = col.find_one({"_id": email}, {"created_at": 1})
    if existing:
        waited = (now - existing["created_at"]).total_seconds()
        if waited < RESEND_COOLDOWN_SECONDS:
            raise ResendTooSoon(math.ceil(RESEND_COOLDOWN_SECONDS - waited))

    code = f"{secrets.randbelow(10 ** CODE_DIGITS):0{CODE_DIGITS}d}"
    col.replace_one(
        {"_id": email},
        {
            "code_hash": _digest(email, code),
            "attempts": 0,
            "purpose": purpose,
            "full_name": full_name,
            "created_at": now,
            "expires_at": now + timedelta(seconds=CODE_TTL_SECONDS),
        },
        upsert=True,
    )
    return IssuedCode(code=code, expires_in=CODE_TTL_SECONDS)


def verify(email: str, code: str, *, db=None, now: datetime | None = None) -> dict:
    """Check a code. Returns the code's record (purpose, full_name) and burns it, or raises OtpError."""
    now = now or datetime.utcnow()
    col = _collection(db)

    record = col.find_one({"_id": email})
    if record is None or record["expires_at"] <= now:
        col.delete_one({"_id": email, "expires_at": {"$lte": now}})
        raise OtpError("expired")

    live = {"_id": email, "code_hash": record["code_hash"], "attempts": {"$lt": MAX_ATTEMPTS}, "expires_at": {"$gt": now}}

    # compare_digest takes the same time whether the first or the last character differs,
    # so response timing doesn't hint at how close a guess was.
    if hmac.compare_digest(record["code_hash"], _digest(email, code)):
        # Delete-on-use, conditioned on the code still being live. If another request just
        # used it, or the third wrong guess just killed it, deleted_count is 0 and we refuse.
        if col.delete_one(live).deleted_count == 1:
            return record
        raise OtpError("expired")

    # Wrong code: count the miss atomically. The `attempts < MAX` condition in the filter
    # means parallel guesses can't sneak past the limit.
    updated = col.find_one_and_update(live, {"$inc": {"attempts": 1}}, return_document=ReturnDocument.AFTER)
    if updated is None or updated["attempts"] >= MAX_ATTEMPTS:
        col.delete_one({"_id": email, "code_hash": record["code_hash"]})
        raise OtpError("too_many_attempts")
    raise OtpError("wrong_code", attempts_left=MAX_ATTEMPTS - updated["attempts"])
