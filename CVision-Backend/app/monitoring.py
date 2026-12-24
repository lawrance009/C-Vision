"""
Error monitoring with Sentry. Off unless SENTRY_DSN is set.

CVs are personal data, and error reports love to carry data along: local variables, request
bodies, and messages like "duplicate key: jordan@example.com". So a report keeps only what is
needed to fix the bug: the type of error, where in the code it happened, and our request ID.
"""

import logging
import os

from app.logging_setup import request_id


def scrub(event: dict, hint: dict | None = None) -> dict:
    for key in ("request", "user", "breadcrumbs", "extra", "server_name"):
        event.pop(key, None)
    for exc in (event.get("exception") or {}).get("values") or []:
        exc["value"] = "(removed)"
        for frame in (exc.get("stacktrace") or {}).get("frames") or []:
            frame.pop("vars", None)
    event.setdefault("tags", {})["request_id"] = request_id.get()
    return event


def setup_monitoring() -> bool:
    dsn = os.getenv("SENTRY_DSN", "").strip()
    if not dsn:
        return False
    import sentry_sdk
    from sentry_sdk.integrations.logging import LoggingIntegration

    sentry_sdk.init(
        dsn=dsn,
        environment=os.getenv("APP_ENV", "development"),
        # The library collects most things unless told not to. `scrub` is the second lock.
        data_collection={"user_info": False, "http_bodies": [], "stack_frame_variables": False},
        max_request_body_size="never",
        max_breadcrumbs=0,
        # Report anything logged as an error; never ship the ordinary log lines (its default).
        integrations=[LoggingIntegration(level=None, event_level=logging.ERROR)],
        auto_enabling_integrations=False,  # no hooks into OpenAI, MongoDB or web requests
        before_send=scrub,
    )
    return True
