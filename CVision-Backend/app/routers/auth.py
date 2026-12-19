"""
Authentication Routes
Email/password signup and login, Google sign-in, and the current-user dependency.

Endpoints are plain `def` (not `async def`) on purpose: they call blocking libraries
(pymongo, bcrypt, Google over HTTP), and FastAPI runs `def` endpoints in a thread pool,
so one slow request doesn't freeze the whole server.
"""

import re
from datetime import datetime

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.auth import create_access_token, decode_access_token, get_password_hash, verify_password
from app.database import get_database
from app.models import GoogleAuthRequest, TokenResponse, UserLogin, UserResponse, UserSignup
from app.services.google_auth import GoogleAuthError, google_client_id, verify_google_access_token

router = APIRouter()
security = HTTPBearer()

INVALID_LOGIN = "Incorrect email or password."


def _users():
    return get_database()["users"]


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
    return {"password": True, "google": bool(client_id), "google_client_id": client_id or None}


@router.post("/signup", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def signup(user_data: UserSignup):
    email = user_data.email.strip().lower()
    if _find_user_by_email(email):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists. Log in instead.")

    now = datetime.utcnow()
    user_doc = {
        "email": email,
        "password": get_password_hash(user_data.password),
        "full_name": user_data.full_name.strip(),
        "auth_providers": ["password"],
        "created_at": now,
        "updated_at": now,
    }
    user_doc["_id"] = _users().insert_one(user_doc).inserted_id
    return _token_response(user_doc)


@router.post("/login", response_model=TokenResponse)
def login(credentials: UserLogin):
    user = _find_user_by_email(credentials.email.strip().lower())
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=INVALID_LOGIN)
    if not user.get("password"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="This account signs in with Google. Use Continue with Google instead.",
        )
    if not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=INVALID_LOGIN)
    return _token_response(user)


@router.post("/google", response_model=TokenResponse)
def google_sign_in(body: GoogleAuthRequest):
    """Sign in or sign up with Google. Links to an existing account with the same verified email."""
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
        "password": None,
        "full_name": profile["full_name"],
        "google_id": profile["google_id"],
        "auth_providers": ["google"],
        "created_at": now,
        "updated_at": now,
    }
    user_doc["_id"] = users.insert_one(user_doc).inserted_id
    return _token_response(user_doc)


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
