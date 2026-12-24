"""
Authentication Routes
Passwordless sign-in with a one-time email code, Google sign-in, and the current-user dependency.

The email-code flow (docs/decisions/0007-passwordless-otp.md):
    1. POST /request-code {email, purpose, full_name?}  -> we email a 6-digit code
    2. POST /verify-code  {email, code}                 -> we return a login token

Endpoints are plain `def` (not `async def`) on purpose: they call blocking libraries
(pymongo, SMTP, Google over HTTP), and FastAPI runs `def` endpoints in a thread pool,
so one slow request doesn't freeze the whole server.
"""

import logging
import re
from datetime import datetime

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pymongo.errors import DuplicateKeyError, OperationFailure

from app.auth import create_access_token, decode_access_token
from app.config import trusted_proxy_hops
from app.database import get_database
from app.models import CodeRequest, CodeVerify, GoogleAuthRequest, TokenResponse, UserResponse
from app.services import otp, rate_limit
from app.services.account import delete_account
from app.services.google_auth import GoogleAuthError, google_client_id, verify_google_access_token
from app.services.mailer import send_email
from app.services.rate_limit import Limit, RateLimited

router = APIRouter()
security = HTTPBearer()
log = logging.getLogger("cvision.auth")

# --- Rate limits -------------------------------------------------------------------
# Three layers, each stopping a different abuse:
#   per IP + email-request: one machine spamming codes to many inboxes (email bombing, our mail bill)
#   per email:              many machines spamming one inbox
#   per IP + verify:        one machine guessing codes across many accounts
# The per-code limit (3 wrong tries, in services/otp.py) is the wall against guessing one account.
REQUEST_PER_IP = Limit("otp-request-ip", hits=10, seconds=10 * 60)
REQUEST_PER_EMAIL = Limit("otp-request-email", hits=5, seconds=60 * 60)
VERIFY_PER_IP = Limit("otp-verify-ip", hits=30, seconds=10 * 60)
GOOGLE_PER_IP = Limit("google-ip", hits=30, seconds=10 * 60)


_users_index_ready = False


def _users():
    """The users collection. The unique index makes the database itself refuse a second account per email."""
    global _users_index_ready
    users = get_database()["users"]
    if not _users_index_ready:
        try:
            users.create_index("email", unique=True)
        except OperationFailure as e:
            # Old duplicate accounts block the index. Sign-in still works; merge them, then restart.
            log.error("auth.email_index_failed", extra={"ctx": {"code": e.code}})
        _users_index_ready = True
    return users


def _insert_user(doc: dict) -> dict:
    """Create the account, or return the existing one if a parallel request just created it."""
    try:
        doc["_id"] = _users().insert_one(doc).inserted_id
        return doc
    except DuplicateKeyError:
        existing = _find_user_by_email(doc["email"])
        if existing is None:
            raise
        return existing


_chain_logged = False


def _client_ip(request: Request) -> str:
    """
    The caller's IP, for rate limits. Behind a proxy every request seems to come from the proxy,
    so set TRUSTED_PROXY_HOPS to the number of our own proxies in front of the app. We count that
    many entries from the END of X-Forwarded-For: earlier ones are written by the client and can be faked.
    """
    global _chain_logged
    hops = trusted_proxy_hops()
    chain = [ip.strip() for ip in ",".join(request.headers.getlist("x-forwarded-for")).split(",") if ip.strip()]
    if chain and not _chain_logged:
        # How many entries a normal visitor arrives with, which is what the setting should be. No addresses.
        log.info("auth.proxy_chain", extra={"ctx": {"entries": len(chain), "trusted_proxy_hops": hops}})
        _chain_logged = True
    if hops and len(chain) >= hops:
        return chain[-hops]
    return request.client.host if request.client else "unknown"


def _too_many(retry_after: int, message: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail=message,
        headers={"Retry-After": str(retry_after)},
    )


def _wait_phrase(seconds: int) -> str:
    if seconds < 90:
        return f"{seconds} seconds"
    return f"{round(seconds / 60)} minutes"


def _find_user_by_email(email: str):
    """Emails are stored lowercase; the regex fallback finds accounts created before that."""
    users = _users()
    user = users.find_one({"email": email})
    if user is None:
        user = users.find_one({"email": {"$regex": f"^{re.escape(email)}$", "$options": "i"}})
    return user


def _token_response(user: dict) -> TokenResponse:
    user_id = str(user["_id"])
    token = create_access_token(data={"sub": user_id, "email": user["email"]})
    return TokenResponse(
        access_token=token,
        user=UserResponse(
            id=user_id,
            email=user["email"],
            full_name=user["full_name"],
            created_at=user["created_at"],
        ),
    )


@router.get("/providers")
def get_providers():
    """Which sign-in methods are switched on. The frontend uses this to set up Google."""
    client_id = google_client_id()
    return {
        "email_code": True,
        "code_ttl_seconds": otp.CODE_TTL_SECONDS,
        "max_attempts": otp.MAX_ATTEMPTS,
        "google": bool(client_id),
        "google_client_id": client_id or None,
    }


# ===== EMAIL CODE =====

def _code_email(code: str, minutes: int) -> str:
    return (
        f"Your CVision sign-in code is: {code}\n\n"
        f"It works once and expires in {minutes} minutes.\n\n"
        "If you didn't ask for this, ignore this email. Nobody can sign in without the code."
    )


NO_ACCOUNT_EMAIL = (
    "Someone tried to sign in to CVision with this email, but there's no account for it yet.\n\n"
    "If it was you, create an account at the sign-up page.\n"
    "If it wasn't, ignore this email."
)


@router.post("/request-code")
def request_code(body: CodeRequest, request: Request, background: BackgroundTasks):
    """
    Email a sign-in code. The answer is the same whether or not the email has an account,
    so this endpoint can't be used to find out who uses CVision (account enumeration):
      - login + unknown email   -> the email says there's no account (no code is made)
      - signup + existing email -> they get a normal sign-in code (it's their inbox anyway)
    The email is sent in the background so the response time doesn't give it away either.
    """
    email = body.email.strip().lower()
    try:
        rate_limit.hit(REQUEST_PER_IP, _client_ip(request))
        rate_limit.hit(REQUEST_PER_EMAIL, email)
    except RateLimited as e:
        raise _too_many(e.retry_after, f"Too many code requests. Try again in {_wait_phrase(e.retry_after)}.")

    user = _find_user_by_email(email)
    if body.purpose == "login" and user is None:
        background.add_task(send_email, email, "Sign-in attempt on CVision", NO_ACCOUNT_EMAIL)
        log.info("otp.no_account")
        return {"sent": True, "expires_in": otp.CODE_TTL_SECONDS, "resend_in": otp.RESEND_COOLDOWN_SECONDS}

    full_name = (body.full_name or "").strip() or None
    if body.purpose == "signup" and user is None and not full_name:
        raise HTTPException(status_code=422, detail="Enter your name to create an account.")

    try:
        issued = otp.issue(email, purpose=body.purpose if user is None else "login", full_name=full_name)
    except otp.ResendTooSoon as e:
        raise _too_many(e.retry_after, f"We just sent you a code. You can ask for a new one in {e.retry_after} seconds.")

    background.add_task(send_email, email, f"{issued.code} is your CVision code", _code_email(issued.code, issued.expires_in // 60))
    log.info("otp.issued", extra={"ctx": {"new_account": user is None}})
    return {"sent": True, "expires_in": issued.expires_in, "resend_in": otp.RESEND_COOLDOWN_SECONDS}


_OTP_MESSAGES = {
    "expired": "This code has expired or was already used. Ask for a new one.",
    "too_many_attempts": f"Too many wrong tries. That code is no longer valid, so ask for a new one.",
}


@router.post("/verify-code", response_model=TokenResponse)
def verify_code(body: CodeVerify, request: Request):
    """
    Trade a code for a login token. Error shape, so the screen knows what to do next:
      400 {reason: "wrong_code", attempts_left}           -> stay on the code screen
      410 {reason: "expired" | "too_many_attempts"}       -> go back and ask for a new code
      429                                                 -> slow down
    """
    email = body.email.strip().lower()
    try:
        rate_limit.hit(VERIFY_PER_IP, _client_ip(request))
    except RateLimited as e:
        raise _too_many(e.retry_after, f"Too many tries from this network. Try again in {_wait_phrase(e.retry_after)}.")

    try:
        record = otp.verify(email, body.code)
    except otp.OtpError as e:
        log.info("otp.rejected", extra={"ctx": {"reason": e.reason}})
        if e.reason == "wrong_code":
            left = e.attempts_left
            return JSONResponse(
                status_code=400,
                content={
                    "detail": f"That code isn't right. You have {left} {'try' if left == 1 else 'tries'} left.",
                    "reason": "wrong_code",
                    "attempts_left": left,
                },
            )
        return JSONResponse(status_code=410, content={"detail": _OTP_MESSAGES[e.reason], "reason": e.reason})

    users = _users()
    now = datetime.utcnow()
    user = _find_user_by_email(email)
    if user is None:
        user = {
            "email": email,
            "full_name": record.get("full_name") or email.split("@")[0],
            "auth_providers": ["email"],
            "email_verified_at": now,
            "created_at": now,
            "updated_at": now,
        }
        user = _insert_user(user)
        log.info("auth.signup", extra={"ctx": {"method": "email"}})
    else:
        # Proving you can read the inbox verifies the email, for old accounts too.
        users.update_one(
            {"_id": user["_id"]},
            {"$set": {"email_verified_at": now, "updated_at": now}, "$addToSet": {"auth_providers": "email"}},
        )
    log.info("auth.login", extra={"ctx": {"method": "email"}})
    return _token_response(user)


# ===== GOOGLE =====

@router.post("/google", response_model=TokenResponse)
def google_sign_in(body: GoogleAuthRequest, request: Request):
    """Sign in or sign up with Google. Links to an existing account with the same verified email."""
    try:
        rate_limit.hit(GOOGLE_PER_IP, _client_ip(request))
    except RateLimited as e:
        raise _too_many(e.retry_after, f"Too many sign-in attempts. Try again in {_wait_phrase(e.retry_after)}.")

    try:
        profile = verify_google_access_token(body.access_token)
    except GoogleAuthError as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(e))

    users = _users()
    now = datetime.utcnow()
    user = users.find_one({"google_id": profile["google_id"]}) or _find_user_by_email(profile["email"])

    if user:
        users.update_one(
            {"_id": user["_id"]},
            {"$set": {"google_id": profile["google_id"], "updated_at": now}, "$addToSet": {"auth_providers": "google"}},
        )
        return _token_response(user)

    user_doc = {
        "email": profile["email"],
        "full_name": profile["full_name"],
        "google_id": profile["google_id"],
        "auth_providers": ["google"],
        "created_at": now,
        "updated_at": now,
    }
    return _token_response(_insert_user(user_doc))


# ===== CURRENT USER =====

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    """Dependency: the signed-in user from the Bearer token, or 401."""
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Your session has expired. Log in again.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_access_token(credentials.credentials)
    if not payload or not payload.get("sub"):
        raise unauthorized
    try:
        user = _users().find_one({"_id": ObjectId(payload["sub"])})
    except InvalidId:
        raise unauthorized
    if user is None:
        raise unauthorized
    return {
        "id": str(user["_id"]),
        "email": user["email"],
        "full_name": user["full_name"],
        "created_at": user["created_at"],
    }


@router.get("/me", response_model=UserResponse)
def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(**current_user)


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_me(current_user: dict = Depends(get_current_user)):
    """Delete the signed-in person's account and everything stored for it. This can't be undone."""
    delete_account(current_user["id"], current_user["email"])
