"""
Authentication Utilities
Handles JWT login tokens. (Sign-in itself is passwordless: see app/services/otp.py.)
"""

from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from dotenv import load_dotenv
import os

load_dotenv()

# JWT Configuration
# The secret signs every login token. If it's missing or guessable, anyone can
# forge a token for any user, so the server refuses to start without a strong one.
SECRET_KEY = os.getenv("SECRET_KEY", "")
_PLACEHOLDER_KEYS = {
    "your-secret-key-change-in-production",
    "your-super-secret-jwt-key-change-this-in-production",
    "generate_a_long_random_string_here",
}
if len(SECRET_KEY) < 32 or SECRET_KEY in _PLACEHOLDER_KEYS:
    raise RuntimeError(
        "SECRET_KEY is missing or too weak. Set a random value of at least 32 "
        "characters in CVision-Backend/.env. Generate one with:\n"
        '  python -c "import secrets; print(secrets.token_urlsafe(64))"'
    )
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30 * 24 * 60  # 30 days

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """
    Create a JWT access token
    
    Args:
        data: Data to encode in the token (usually user_id and email)
        expires_delta: Optional expiration time
        
    Returns:
        str: Encoded JWT token
    """
    to_encode = data.copy()
    
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    
    return encoded_jwt


def decode_access_token(token: str) -> Optional[dict]:
    """
    Decode and verify a JWT token
    
    Args:
        token: JWT token string
        
    Returns:
        dict: Decoded token data or None if invalid
    """
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except JWTError:
        return None

