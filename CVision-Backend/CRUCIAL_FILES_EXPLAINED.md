# 🔑 Crucial Backend Files - Deep Dive

## Why These Files Matter

These are the **core files** that make everything work. Understanding these = understanding the entire backend!

---

## 1. `main.py` - The Heart of the Backend

### What It Does
- **Creates the FastAPI application**
- **Configures CORS** (allows frontend-backend communication)
- **Registers all API routes**
- **Starts the web server**

### Key Code Breakdown

```python
# 1. Create FastAPI app instance
app = FastAPI(
    title="CVision API",
    description="AI-Powered Resume Analyzer and Builder",
    version="1.0.0"
)
```
**Why**: This creates your API server. Everything else attaches to this `app` object.

```python
# 2. Configure CORS (CRITICAL!)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows any origin (frontend URL)
    allow_methods=["*"],  # Allows GET, POST, PUT, DELETE
    allow_headers=["*"],  # Allows any headers
)
```
**Why**: Without this, browser blocks requests from frontend to backend. This is why you got CORS errors!

```python
# 3. Register routes
app.include_router(auth.router, prefix="/api/auth")
```
**Why**: This connects your route files to the main app. Without this, your endpoints don't exist!

### How It Works
1. You run `python main.py`
2. FastAPI starts server on port 8000
3. All routes become available at `http://localhost:8000/api/...`
4. Frontend can now make requests!

---

## 2. `app/database.py` - Database Connection

### What It Does
- **Connects to MongoDB**
- **Provides database instance to all routes**
- **Uses singleton pattern** (one connection, reused everywhere)

### Key Code Breakdown

```python
# Global variables (shared across all requests)
_client: MongoClient = None
_database: Database = None

def get_database() -> Database:
    global _database, _client
    
    if _database is None:
        # First time: Create connection
        _client = MongoClient(MONGODB_URI)
        _database = _client[DATABASE_NAME]
    
    # Next times: Return existing connection
    return _database
```

### Why Singleton Pattern?
- **Efficient**: One connection instead of creating new ones
- **Fast**: Reuses existing connection
- **Safe**: MongoDB handles multiple requests on one connection

### How It's Used
```python
# In any route file:
from app.database import get_database

@router.get("/users")
async def get_users():
    db = get_database()  # Gets the database instance
    users = db["users"].find()  # Access "users" collection
    return users
```

### MongoDB Collections (Like Tables)
- `users` - User accounts
- `resumes` - Uploaded resume files
- `job_descriptions` - Job postings
- `analyses` - Analysis results
- `cvs` - Built CVs
- `cv_templates` - CV template designs

---

## 3. `app/auth.py` - Security Functions

### What It Does
- **Hashes passwords** (never store plain passwords!)
- **Creates JWT tokens** (for authentication)
- **Verifies JWT tokens** (check if user is logged in)

### Password Hashing

```python
def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)
```

**Example:**
- Input: `"mypassword123"`
- Output: `"$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5GyY5GyY5GyY5G"`

**Why Hash?**
- If database is hacked, passwords are unreadable
- One-way function (can't reverse it)
- Even same password = different hash each time

**How Verification Works:**
```python
def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)
    # Compares plain password with hash
    # Returns True if match, False if not
```

### JWT Tokens

**What is JWT?**
- JSON Web Token
- Encoded string containing user info
- Signed with secret key (can't be tampered with)

**Token Structure:**
```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c
```

**Parts:**
1. **Header**: Algorithm used
2. **Payload**: User data (user_id, email, expiration)
3. **Signature**: Ensures token wasn't modified

**Creating Token:**
```python
def create_access_token(data: dict) -> str:
    # data = {"sub": "user_id", "email": "user@email.com"}
    token = jwt.encode(data, SECRET_KEY, algorithm="HS256")
    return token
```

**Decoding Token:**
```python
def decode_access_token(token: str) -> dict:
    payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
    return payload  # Returns {"sub": "user_id", "email": "..."}
```

**Why JWT?**
- Stateless (server doesn't store sessions)
- Secure (signed with secret key)
- Contains user info (no need to query database)
- Expires automatically (30 days in our case)

---

## 4. `app/routers/auth.py` - Authentication Routes

### What It Does
- **Handles user signup**
- **Handles user login**
- **Returns JWT tokens**
- **Protects routes** (verifies user is logged in)

### Signup Endpoint

```python
@router.post("/signup", response_model=TokenResponse)
async def signup(user_data: UserSignup):
    # 1. Check if email already exists
    existing_user = users_collection.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException("Email already registered")
    
    # 2. Hash the password (NEVER store plain password!)
    hashed_password = get_password_hash(user_data.password)
    
    # 3. Create user document
    user_doc = {
        "email": user_data.email,
        "password": hashed_password,  # Hashed, not plain!
        "full_name": user_data.full_name,
        "created_at": datetime.utcnow()
    }
    
    # 4. Save to database
    result = users_collection.insert_one(user_doc)
    user_id = str(result.inserted_id)
    
    # 5. Create JWT token
    token_data = {"sub": user_id, "email": user_data.email}
    access_token = create_access_token(token_data)
    
    # 6. Return token + user info
    return {
        "access_token": access_token,
        "user": {
            "id": user_id,
            "email": user_data.email,
            "full_name": user_data.full_name
        }
    }
```

**Flow:**
1. User submits form → Frontend sends POST request
2. Backend validates email doesn't exist
3. Backend hashes password
4. Backend saves to MongoDB
5. Backend creates JWT token
6. Backend returns token to frontend
7. Frontend saves token to localStorage

### Login Endpoint

```python
@router.post("/login")
async def login(credentials: UserLogin):
    # 1. Find user by email
    user = users_collection.find_one({"email": credentials.email})
    if not user:
        raise HTTPException("Invalid email or password")
    
    # 2. Verify password
    if not verify_password(credentials.password, user["password"]):
        raise HTTPException("Invalid email or password")
    
    # 3. Create token
    token = create_access_token({"sub": str(user["_id"]), "email": user["email"]})
    
    # 4. Return token
    return {"access_token": token, "user": user_info}
```

**Flow:**
1. User enters email/password
2. Backend finds user in database
3. Backend compares password with hash
4. If match → Create token
5. Return token to frontend

### Protected Route Helper

```python
async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
) -> dict:
    # 1. Extract token from header
    # Header: "Authorization: Bearer eyJhbGci..."
    token = credentials.credentials
    
    # 2. Decode token
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException("Invalid token")
    
    # 3. Get user_id from token
    user_id = payload.get("sub")
    
    # 4. Get user from database
    user = users_collection.find_one({"_id": ObjectId(user_id)})
    
    # 5. Return user data
    return {
        "id": str(user["_id"]),
        "email": user["email"],
        "full_name": user["full_name"]
    }
```

**How to Use:**
```python
@router.get("/protected")
async def protected_route(current_user: dict = Depends(get_current_user)):
    # This function automatically:
    # 1. Gets token from request header
    # 2. Verifies token is valid
    # 3. Gets user from database
    # 4. Injects user into current_user parameter
    
    return {"message": f"Hello {current_user['full_name']}"}
```

**If token is invalid:**
- `get_current_user` raises HTTPException
- Route never executes
- User gets 401 Unauthorized error

---

## 5. `app/routers/analysis.py` - Resume Analysis

### What It Does
- **Uploads resume files** (PDF/DOCX)
- **Extracts text** from files
- **Analyzes resume** against job description
- **Returns AI-powered feedback**

### File Upload

```python
@router.post("/upload")
async def upload_resume(
    file: UploadFile = File(...),  # FastAPI handles file upload
    current_user: dict = Depends(get_current_user)  # Must be logged in
):
    # 1. Validate file type
    file_ext = file.filename.split(".")[-1].lower()
    if file_ext not in ["pdf", "docx", "doc"]:
        raise HTTPException("Invalid file type")
    
    # 2. Read file content (bytes)
    file_content = await file.read()
    
    # 3. Extract text using parser service
    resume_text = parse_resume(file_content, file_ext)
    
    # 4. Save to database
    resume_doc = {
        "user_id": current_user["id"],  # Who uploaded it
        "file_name": file.filename,
        "resume_text": resume_text,  # Extracted text
        "created_at": datetime.utcnow()
    }
    result = resumes_collection.insert_one(resume_doc)
    
    return {"resume_id": str(result.inserted_id)}
```

**Key Points:**
- `UploadFile` is FastAPI's file handler
- `await file.read()` gets file as bytes
- Text extraction happens in service layer
- Always save `user_id` to know who owns it

### Analysis Endpoint

```python
@router.post("/analyze")
async def analyze_resume(
    resume_id: str = Form(...),
    job_description_text: str = Form(...),
    current_user: dict = Depends(get_current_user)
):
    # 1. Get resume from database
    resume = resumes_collection.find_one({
        "_id": ObjectId(resume_id),
        "user_id": current_user["id"]  # Security: Only user's own resumes
    })
    
    if not resume:
        raise HTTPException("Resume not found")
    
    # 2. Call AI service
    analysis_result = analyze_resume_job_fit(
        resume["resume_text"],
        job_description_text
    )
    
    # 3. Save analysis to database
    analysis_doc = {
        "user_id": current_user["id"],
        "resume_id": resume_id,
        "fit_score": analysis_result["fit_score"],
        "strengths": analysis_result["strengths"],
        "weaknesses": analysis_result["weaknesses"],
        "recommendations": analysis_result["recommendations"],
        "created_at": datetime.utcnow()
    }
    analyses_collection.insert_one(analysis_doc)
    
    # 4. Return results
    return analysis_result
```

**Security Note:**
```python
"user_id": current_user["id"]  # Always check user owns the resource!
```
This prevents users from accessing other users' resumes!

---

## 6. `app/services/ai_service.py` - OpenAI Integration

### What It Does
- **Sends resume + job description to OpenAI**
- **Gets AI analysis back**
- **Parses and structures the response**

### Key Function

```python
def analyze_resume_job_fit(resume_text: str, job_description: str) -> Dict:
    # 1. Create prompt for AI
    prompt = f"""
    You are an expert resume analyzer. 
    Analyze this resume against job description:
    
    RESUME: {resume_text}
    JOB: {job_description}
    
    Return JSON with:
    - fit_score (0-100)
    - strengths (list)
    - weaknesses (list)
    - recommendations (list)
    """
    
    # 2. Call OpenAI API
    response = client.chat.completions.create(
        model="gpt-4o-mini",  # Cost-effective model
        messages=[
            {"role": "system", "content": "You are an expert career advisor."},
            {"role": "user", "content": prompt}
        ],
        temperature=0.7,  # Creativity level (0-1)
        max_tokens=1500   # Max response length
    )
    
    # 3. Extract response
    ai_response = response.choices[0].message.content
    
    # 4. Parse JSON from response
    analysis_data = json.loads(ai_response)
    
    return analysis_data
```

### How OpenAI Works
1. **Send prompt** → OpenAI API
2. **AI processes** → Analyzes resume vs job
3. **AI responds** → JSON with analysis
4. **We parse** → Extract structured data
5. **We return** → To frontend

### Error Handling
```python
try:
    # Call OpenAI
    response = client.chat.completions.create(...)
except Exception as e:
    # If OpenAI fails, return fallback data
    return {
        "fit_score": 70.0,
        "strengths": ["Resume structure is clear"],
        "weaknesses": ["Could better match requirements"],
        ...
    }
```

**Why fallback?**
- If OpenAI API is down, app still works
- User gets basic analysis instead of error
- Better user experience

---

## 7. `app/models.py` - Data Models

### What It Does
- **Defines data structures** using Pydantic
- **Validates input** automatically
- **Type hints** for better code

### Example Models

```python
class UserSignup(BaseModel):
    email: EmailStr        # Must be valid email format
    password: str          # Required string
    full_name: str         # Required string

class JobDescription(BaseModel):
    title: str
    description: str
    requirements: Optional[List[str]] = None  # Optional field
    company: Optional[str] = None
```

### Why Pydantic?
1. **Automatic Validation**
   - If email is invalid → Error before function runs
   - If required field missing → Error
   
2. **Type Safety**
   - IDE knows what fields exist
   - Catches errors before runtime
   
3. **Auto Documentation**
   - FastAPI uses models to generate Swagger UI
   - Shows what data is expected

### How It Works
```python
@router.post("/signup")
async def signup(user_data: UserSignup):  # FastAPI validates automatically!
    # user_data.email is guaranteed to be valid email
    # user_data.password is guaranteed to be string
    # If validation fails, FastAPI returns 422 error automatically
    ...
```

---

## 🔄 Request Flow Example

### Complete Flow: User Analyzes Resume

```
1. USER ACTION
   User clicks "Analyze My CV" button
   ↓
2. FRONTEND
   AnalyzeCV.jsx → handleUpload()
   ↓
3. HTTP REQUEST
   POST http://localhost:8000/api/analysis/upload
   Headers: { Authorization: "Bearer <token>" }
   Body: FormData with file
   ↓
4. BACKEND ROUTE
   app/routers/analysis.py → upload_resume()
   ↓
5. AUTHENTICATION
   Depends(get_current_user) → Verifies JWT token
   ↓
6. FILE PROCESSING
   app/services/resume_parser.py → parse_resume()
   ↓
7. DATABASE
   MongoDB → resumes_collection.insert_one()
   ↓
8. RESPONSE
   { "resume_id": "123", "message": "Uploaded" }
   ↓
9. FRONTEND
   Receives response, shows step 2 (job description)
   ↓
10. USER ENTERS JOB DESCRIPTION
    User pastes job description
    ↓
11. FRONTEND
    AnalyzeCV.jsx → handleAnalyze()
    ↓
12. HTTP REQUEST
    POST http://localhost:8000/api/analysis/analyze
    Body: { resume_id, job_description_text }
    ↓
13. BACKEND ROUTE
    app/routers/analysis.py → analyze_resume()
    ↓
14. GET RESUME
    MongoDB → resumes_collection.find_one()
    ↓
15. AI SERVICE
    app/services/ai_service.py → analyze_resume_job_fit()
    ↓
16. OPENAI API
    Sends prompt → Gets analysis
    ↓
17. SAVE ANALYSIS
    MongoDB → analyses_collection.insert_one()
    ↓
18. RESPONSE
    { fit_score: 85, strengths: [...], ... }
    ↓
19. FRONTEND
    Displays beautiful results page
```

---

## 🎯 Key Takeaways

### 1. Separation of Concerns
- **Routes** (`routers/`) - Handle HTTP requests
- **Services** (`services/`) - Business logic
- **Models** (`models.py`) - Data structures
- **Database** (`database.py`) - Data access

### 2. Security Layers
- **Password hashing** - Never store plain passwords
- **JWT tokens** - Secure authentication
- **User verification** - Check user owns resources
- **Input validation** - Pydantic models

### 3. Error Handling
- **Try/except** - Catch errors gracefully
- **HTTPException** - Return proper error codes
- **Fallbacks** - App works even if services fail

### 4. Best Practices
- **Environment variables** - Secrets in `.env`
- **Type hints** - Better code quality
- **Documentation** - Docstrings explain functions
- **Modular code** - Reusable functions

---

## 📚 Study Order

1. **Start**: `main.py` - Understand how app starts
2. **Database**: `app/database.py` - How data is stored
3. **Auth**: `app/auth.py` - Security basics
4. **Routes**: `app/routers/auth.py` - How endpoints work
5. **Services**: `app/services/ai_service.py` - Business logic
6. **Models**: `app/models.py` - Data structures

---

This is your backend bible! Study these files and you'll understand everything! 🚀





