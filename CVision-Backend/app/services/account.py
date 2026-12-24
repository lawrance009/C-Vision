"""Deleting an account and everything stored for it (docs/decisions/0012-delete-my-data.md)."""

import logging

from bson import ObjectId

from app.database import get_database

log = logging.getLogger("cvision.account")

# Every collection that holds a person's data under `user_id`.
# Adding a new one? Add it here too: tests/test_account_deletion.py checks the code against this list.
USER_COLLECTIONS = ("resumes", "job_descriptions", "analyses", "cvs")


def account_exists(user_id: str) -> bool:
    return get_database()["users"].find_one({"_id": ObjectId(user_id)}, {"_id": 1}) is not None


def _delete_content(user_id: str) -> int:
    db = get_database()
    return sum(db[name].delete_many({"user_id": user_id}).deleted_count for name in USER_COLLECTIONS)


def delete_account(user_id: str, email: str) -> None:
    """
    Order matters. The account goes last, so if the database fails halfway the person can still
    sign in and press delete again; nothing is left behind that nobody can reach.
    The second pass catches anything another tab saved while the first one ran.
    """
    db = get_database()
    removed = _delete_content(user_id)
    db["login_codes"].delete_one({"_id": email.strip().lower()})
    db["users"].delete_one({"_id": ObjectId(user_id)})
    removed += _delete_content(user_id)
    log.info("account.deleted", extra={"ctx": {"documents": removed}})
