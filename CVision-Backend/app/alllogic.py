"""
================================================================================
COMPLETE AUTHENTICATION LOGIC - ALL IN ONE FILE
================================================================================
This file contains all authentication logic for easy documentation and reference.
It consolidates:
- Password hashing and verification
- JWT token creation and decoding
- User signup, login, and authentication endpoints
- Protected route dependencies

File Location: CVision-Backend/app/alllogic.py
================================================================================
"""

# ============================================================================
# IMPORTS
# ============================================================================

from datetime import datetime, timedelta
from typing import Optional
from fastapi import APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel, EmailStr
from dotenv import load_dotenv
from bson import ObjectId
import os

# Load environment variables
load_dotenv()

# ============================================================================
# CONFIGURATION
# ============================================================================

# JWT Configuration
SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30 * 24 * 60  # 30 days

# Password hashing configuration
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# FastAPI Router and Security
router = APIRouter()
security = HTTPBearer()

# ============================================================================
# DATA MODELS
# ============================================================================

class UserSignup(BaseModel):
    """Model for user signup request"""
    email: EmailStr
    password: str
    full_name: str


class UserLogin(BaseModel):
    """Model for user login request"""
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    """Model for user response (without password)"""
    id: str
    email: str
    full_name: str
    created_at: datetime


class TokenResponse(BaseModel):
    """Model for JWT token response"""
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# ============================================================================
# DATABASE HELPER (Simplified for this file)
# ============================================================================

def get_database():
    """
    Get MongoDB database connection.
    Note: In production, this would use the database.py module.
    """
    from pymongo import MongoClient
    from dotenv import load_dotenv
    import os
    
    load_dotenv()
    MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    DATABASE_NAME = os.getenv("DATABASE_NAME", "cvision_db")
    
    client = MongoClient(MONGODB_URI)
    return client[DATABASE_NAME]


# ============================================================================
# PASSWORD UTILITIES
# ============================================================================

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Verify a plain text password against its hash.
    
    Args:
        plain_password: The password in plain text
        hashed_password: The hashed password from database
        
    Returns:
        bool: True if password matches, False otherwise
    """
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    """
    Hash a password using bcrypt.
    
    Args:
        password: Plain text password
        
    Returns:
        str: Hashed password
    """
    return pwd_context.hash(password)


# ============================================================================
# JWT TOKEN UTILITIES
# ============================================================================

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """
    Create a JWT access token.
    
    Args:
        data: Data to encode in the token (usually user_id and email)
        expires_delta: Optional expiration time override
        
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
    Decode and verify a JWT token.
    
    Args:
        token: JWT token string
        
    Returns:
        dict: Decoded token data or None if invalid/expired
    """
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except JWTError:
        return None


# ============================================================================
# AUTHENTICATION DEPENDENCY
# ============================================================================

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
) -> dict:
    """
    Dependency function to get current authenticated user from JWT token.
    This is used to protect routes that require authentication.
    
    Args:
        credentials: HTTP Bearer token credentials from request header
        
    Returns:
        dict: Current user data with id, email, and full_name
        
    Raises:
        HTTPException: If token is invalid, expired, or user not found
    """
    token = credentials.credentials
    payload = decode_access_token(token)
    
    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    user_id = payload.get("sub")
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Get user from database
    db = get_database()
    users_collection = db["users"]
    user = users_collection.find_one({"_id": ObjectId(user_id)})
    
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found"
        )
    
    return {
        "id": str(user["_id"]),
        "email": user["email"],
        "full_name": user["full_name"]
    }


# ============================================================================
# AUTHENTICATION ROUTES
# ============================================================================

@router.post("/signup", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def signup(user_data: UserSignup):
    """
    Create a new user account.
    
    Flow:
    1. Check if email already exists
    2. Hash the password
    3. Create user document in database
    4. Generate JWT token
    5. Return token and user info
    
    Args:
        user_data: User signup information (email, password, full_name)
        
    Returns:
        TokenResponse: JWT token and user information
        
    Raises:
        HTTPException: If email already registered
    """
    db = get_database()
    users_collection = db["users"]
    
    # Check if user already exists
    existing_user = users_collection.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Hash password
    hashed_password = get_password_hash(user_data.password)
    
    # Create user document
    user_doc = {
        "email": user_data.email,
        "password": hashed_password,
        "full_name": user_data.full_name,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    
    # Insert user
    result = users_collection.insert_one(user_doc)
    user_id = str(result.inserted_id)
    
    # Create access token
    token_data = {"sub": user_id, "email": user_data.email}
    access_token = create_access_token(data=token_data)
    
    # Return token and user info
    return TokenResponse(
        access_token=access_token,
        user=UserResponse(
            id=user_id,
            email=user_data.email,
            full_name=user_data.full_name,
            created_at=user_doc["created_at"]
        )
    )


@router.post("/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    """
    Authenticate user and return JWT token.
    
    Flow:
    1. Find user by email
    2. Verify password
    3. Generate JWT token
    4. Return token and user info
    
    Args:
        credentials: User login credentials (email, password)
        
    Returns:
        TokenResponse: JWT token and user information
        
    Raises:
        HTTPException: If email or password is invalid
    """
    db = get_database()
    users_collection = db["users"]
    
    # Find user by email
    user = users_collection.find_one({"email": credentials.email})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    
    # Verify password
    if not verify_password(credentials.password, user["password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    
    # Create access token
    user_id = str(user["_id"])
    token_data = {"sub": user_id, "email": user["email"]}
    access_token = create_access_token(data=token_data)
    
    # Return token and user info
    return TokenResponse(
        access_token=access_token,
        user=UserResponse(
            id=user_id,
            email=user["email"],
            full_name=user["full_name"],
            created_at=user["created_at"]
        )
    )


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    """
    Get current authenticated user information.
    
    This is a protected route that requires a valid JWT token.
    The get_current_user dependency automatically validates the token.
    
    Args:
        current_user: Automatically injected by get_current_user dependency
        
    Returns:
        UserResponse: Current user data
    """
    db = get_database()
    users_collection = db["users"]
    user = users_collection.find_one({"_id": ObjectId(current_user["id"])})
    
    return UserResponse(
        id=str(user["_id"]),
        email=user["email"],
        full_name=user["full_name"],
        created_at=user["created_at"]
    )


# ============================================================================
# USAGE EXAMPLE
# ============================================================================

"""
HOW TO USE THIS AUTHENTICATION SYSTEM:

1. SIGNUP (Create Account):
   POST /api/auth/signup
   Body: {
     "email": "user@example.com",
     "password": "securepassword123",
     "full_name": "John Doe"
   }
   Response: {
     "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
     "token_type": "bearer",
     "user": { "id": "...", "email": "...", "full_name": "...", "created_at": "..." }
   }

2. LOGIN (Authenticate):
   POST /api/auth/login
   Body: {
     "email": "user@example.com",
     "password": "securepassword123"
   }
   Response: Same as signup

3. PROTECTED ROUTES (Use Token):
   GET /api/auth/me
   Headers: {
     "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
   }
   Response: { "id": "...", "email": "...", "full_name": "...", "created_at": "..." }

4. PROTECT OTHER ROUTES:
   @router.get("/protected")
   async def protected_route(current_user: dict = Depends(get_current_user)):
       return {"message": f"Hello {current_user['full_name']}"}
"""

