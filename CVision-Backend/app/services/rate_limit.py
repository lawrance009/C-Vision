"""
Rate limiting: "at most N hits per key in a time window".

How it works (fixed window counter):
    Time is cut into windows (say, 10 minutes). Each (key, window) pair gets one counter
    document in MongoDB. Every hit does ONE atomic `$inc` with upsert, so two requests
    arriving at the same moment can never both read "4" and both write "5": the database
    does the increment itself. If the count after the increment is over the limit, the
    hit is refused with how long until the window resets.

Why MongoDB and not a Python dict:
    A dict lives inside one process. Production runs several workers (and maybe several
    servers); each would have its own dict and an attacker gets N times the limit.
    A shared store fixes that. Redis is the classic choice; we already run MongoDB, so we
    use it here and can swap the store later without touching the callers.

Known trade-off:
    A fixed window allows a burst at the boundary (limit hits at 9:59, limit more at 10:00).
    A sliding window fixes that at the cost of more storage. For login it doesn't matter:
    the OTP attempt limit is the real brute-force wall; this layer stops floods and abuse.

Old counters delete themselves: a TTL index on `expires_at` lets MongoDB clean them up.
"""

import math
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from pymongo import ReturnDocument

from app.database import get_database

COLLECTION = "rate_limits"
_indexes_ready = False


@dataclass(frozen=True)
class Limit:
    """`hits` allowed per `seconds`. `name` keeps different limits on the same key apart."""
    name: str
    hits: int
    seconds: int


class RateLimited(Exception):
    def __init__(self, retry_after: int):
        super().__init__(f"Rate limited, retry after {retry_after}s")
        self.retry_after = retry_after


def _collection(db=None):
    global _indexes_ready
    db = db if db is not None else get_database()
    col = db[COLLECTION]
    if not _indexes_ready:
        col.create_index("expires_at", expireAfterSeconds=0)
        _indexes_ready = True
    return col


def hit(limit: Limit, key: str, *, db=None, now: datetime | None = None) -> int:
    """Count one hit. Returns how many hits are left, or raises RateLimited."""
    now = now or datetime.utcnow()
    # Our datetimes are naive UTC. A bare .timestamp() would read them as LOCAL time and
    # shift every window by the machine's timezone offset, so say they're UTC explicitly.
    epoch = now.replace(tzinfo=timezone.utc).timestamp()
    bucket = int(epoch // limit.seconds)
    window_end = datetime.utcfromtimestamp((bucket + 1) * limit.seconds)

    doc = _collection(db).find_one_and_update(
        {"_id": f"{limit.name}:{key}:{bucket}"},
        {"$inc": {"count": 1}, "$setOnInsert": {"expires_at": window_end + timedelta(seconds=5)}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    if doc["count"] > limit.hits:
        raise RateLimited(max(1, math.ceil((window_end - now).total_seconds())))
    return limit.hits - doc["count"]
