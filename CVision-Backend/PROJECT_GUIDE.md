# CVision Project - Complete Development Guide

## 📚 Table of Contents
1. [Project Overview](#project-overview)
2. [Backend Architecture](#backend-architecture)
3. [Frontend Architecture](#frontend-architecture)
4. [Key Concepts Explained](#key-concepts-explained)
5. [How Everything Connects](#how-everything-connects)
6. [Step-by-Step Development Process](#step-by-step-development-process)

---

## 🎯 Project Overview

### What is CVision?
CVision is an AI-powered resume analyzer and builder that helps job seekers:
- **Analyze** their resumes against job descriptions
- **Build** professional CVs using templates
- Get **AI-powered feedback** and recommendations

### Tech Stack
- **Backend**: FastAPI (Python) + MongoDB
- **Frontend**: React + Vite
- **AI**: OpenAI API
- **Authentication**: JWT tokens
- **File Processing**: PyPDF2, python-docx
- **PDF Generation**: ReportLab

---

## 🏗️ Backend Architecture

### Project Structure
```
CVision-Backend/
├── main.py                 # Entry point - FastAPI app
├── requirements.txt         # Python dependencies
├── .env                    # Environment variables (not in git)
├── app/
│   ├── __init__.py
│   ├── database.py        # MongoDB connection
│   ├── auth.py            # JWT & password hashing
│   ├── models.py          # Data models (Pydantic)
│   ├── routers/           # API endpoints
│   │   ├── auth.py        # Login, signup, user routes
│   │   ├── templates.py   # CV template routes
│   │   ├── cv_builder.py  # CV creation routes
│   │   └── analysis.py    # Resume analysis routes
│   └── services/          # Business logic
│       ├── resume_parser.py  # Extract text from PDF/DOCX
│       ├── ai_service.py     # OpenAI integration
│       └── pdf_generator.py  # Generate PDF resumes
```

---

## 📁 Backend Files Explained

### 1. `main.py` - The Entry Point

**What it does:**
- Creates the FastAPI application
- Configures CORS (allows frontend to talk to backend)
- Registers all API routes
- Starts the server

**Key Code:**
```python
# Create FastAPI app
app = FastAPI(title="CVision API")

# Configure CORS - VERY IMPORTANT!
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows frontend to make requests
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routes
app.include_router(auth.router, prefix="/api/auth")
app.include_router(analysis.router, prefix="/api/analysis")
```

**Why CORS?**
- Browsers block requests from `localhost:5173` (frontend) to `localhost:8000` (backend)
- CORS middleware tells browser: "It's OK, allow this!"
- Without CORS, you get "CORS error" in browser

---

### 2. `app/database.py` - MongoDB Connection

**What it does:**
- Connects to MongoDB database
- Provides a reusable database connection
- Uses singleton pattern (one connection for entire app)

**Key Code:**
```python
def get_database() -> Database:
    global _database, _client
    
    if _database is None:
        _client = MongoClient(MONGODB_URI)  # Connect
        _database = _client[DATABASE_NAME]   # Select database
    
    return _database
```

**How it works:**
- First call: Creates connection
- Next calls: Reuses same connection (faster!)
- Connection string from `.env` file

**Collections (Tables) in MongoDB:**
- `users` - User accounts
- `resumes` - Uploaded resumes
- `job_descriptions` - Job postings
- `analyses` - Analysis results
- `cvs` - Built CVs
- `cv_templates` - CV templates

---

### 3. `app/auth.py` - Authentication Utilities

**What it does:**
- Hashes passwords (bcrypt)
- Creates JWT tokens
- Verifies JWT tokens

**Key Functions:**

**Password Hashing:**
```python
def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)
    # Turns "mypassword123" into "$2b$12$xyz..."
    # NEVER store plain passwords!
```

**JWT Token Creation:**
```python
def create_access_token(data: dict) -> str:
    # data = {"sub": "user_id", "email": "user@email.com"}
    token = jwt.encode(data, SECRET_KEY, algorithm="HS256")
    return token
    # Returns: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Why JWT?**
- Stateless: Server doesn't need to store sessions
- Secure: Signed with secret key
- Contains user info (user_id, email)
- Expires after 30 days

---

### 4. `app/models.py` - Data Models

**What it does:**
- Defines data structures using Pydantic
- Validates data automatically
- Type hints for better code

**Example:**
```python
class UserSignup(BaseModel):
    email: EmailStr        # Must be valid email
    password: str          # Required string
    full_name: str         # Required string
```

**Why Pydantic?**
- Automatic validation
- Type checking
- Clear error messages
- Auto-generates API docs

---

### 5. `app/routers/auth.py` - Authentication Routes

**What it does:**
- Handles user signup
- Handles user login
- Returns JWT tokens
- Protected route to get current user

**Signup Flow:**
```python
@router.post("/signup")
async def signup(user_data: UserSignup):
    # 1. Check if user exists
    existing_user = users_collection.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException("Email already registered")
    
    # 2. Hash password
    hashed_password = get_password_hash(user_data.password)
    
    # 3. Save to database
    user_doc = {
        "email": user_data.email,
        "password": hashed_password,  # Never store plain password!
        "full_name": user_data.full_name
    }
    users_collection.insert_one(user_doc)
    
    # 4. Create JWT token
    token = create_access_token({"sub": user_id, "email": email})
    
    # 5. Return token to frontend
    return {"access_token": token, "user": user_info}
```

**Login Flow:**
```python
@router.post("/login")
async def login(credentials: UserLogin):
    # 1. Find user by email
    user = users_collection.find_one({"email": credentials.email})
    
    # 2. Verify password
    if not verify_password(credentials.password, user["password"]):
        raise HTTPException("Invalid password")
    
    # 3. Create token and return
    return {"access_token": token, "user": user_info}
```

**Protected Routes:**
```python
async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    # 1. Extract token from header: "Bearer eyJhbGci..."
    token = credentials.credentials
    
    # 2. Decode and verify token
    payload = decode_access_token(token)
    
    # 3. Get user from database
    user = users_collection.find_one({"_id": ObjectId(payload["sub"])})
    
    # 4. Return user data
    return user
```

**How to use in routes:**
```python
@router.get("/protected")
async def protected_route(current_user: dict = Depends(get_current_user)):
    # This route requires authentication!
    # current_user is automatically injected
    return {"message": f"Hello {current_user['full_name']}"}
```

---

### 6. `app/routers/analysis.py` - Resume Analysis

**What it does:**
- Uploads resume files (PDF/DOCX)
- Extracts text from files
- Analyzes resume against job description
- Returns AI-powered feedback

**Upload Flow:**
```python
@router.post("/upload")
async def upload_resume(file: UploadFile, current_user = Depends(...)):
    # 1. Validate file type
    if file.filename not in ["pdf", "docx"]:
        raise HTTPException("Invalid file type")
    
    # 2. Read file content
    file_content = await file.read()  # Bytes
    
    # 3. Extract text
    resume_text = parse_resume(file_content, file_type)
    
    # 4. Save to database
    resume_doc = {
        "user_id": current_user["id"],
        "resume_text": resume_text,
        "file_name": file.filename
    }
    resumes_collection.insert_one(resume_doc)
    
    return {"resume_id": resume_id}
```

**Analysis Flow:**
```python
@router.post("/analyze")
async def analyze_resume(resume_id, job_description_text, current_user):
    # 1. Get resume from database
    resume = resumes_collection.find_one({"_id": ObjectId(resume_id)})
    
    # 2. Call AI service
    analysis_result = analyze_resume_job_fit(
        resume["resume_text"],
        job_description_text
    )
    
    # 3. Save analysis to database
    analyses_collection.insert_one(analysis_result)
    
    # 4. Return results
    return analysis_result
```

---

### 7. `app/services/resume_parser.py` - File Processing

**What it does:**
- Extracts text from PDF files
- Extracts text from DOCX files
- Returns plain text for AI analysis

**PDF Extraction:**
```python
def extract_text_from_pdf(file_content: bytes) -> str:
    pdf_file = BytesIO(file_content)  # Convert bytes to file-like object
    pdf_reader = PyPDF2.PdfReader(pdf_file)
    
    text = ""
    for page in pdf_reader.pages:
        text += page.extract_text() + "\n"
    
    return text
```

**DOCX Extraction:**
```python
def extract_text_from_docx(file_content: bytes) -> str:
    docx_file = BytesIO(file_content)
    doc = Document(docx_file)  # python-docx library
    
    text = ""
    for paragraph in doc.paragraphs:
        text += paragraph.text + "\n"
    
    return text
```

---

### 8. `app/services/ai_service.py` - OpenAI Integration

**What it does:**
- Sends resume + job description to OpenAI
- Gets AI analysis back
- Parses and returns structured results

**Key Code:**
```python
def analyze_resume_job_fit(resume_text: str, job_description: str):
    # 1. Create prompt for AI
    prompt = f"""
    Analyze this resume against job description:
    
    RESUME: {resume_text}
    JOB: {job_description}
    
    Return JSON with fit_score, strengths, weaknesses, etc.
    """
    
    # 2. Call OpenAI API
    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}]
    )
    
    # 3. Parse response
    analysis = json.loads(response.choices[0].message.content)
    
    return analysis
```

**Why GPT-4o-mini?**
- Cost-effective
- Fast responses
- Good enough for resume analysis
- Can upgrade to GPT-4 for better results

---

### 9. `app/routers/cv_builder.py` - CV Building

**What it does:**
- Creates and saves CVs
- Updates existing CVs
- Generates PDF downloads
- Lists user's CVs

**Save CV Flow:**
```python
@router.post("/")
async def create_cv(cv_request: CVSaveRequest, current_user):
    # 1. Verify template exists
    template = templates_collection.find_one({"_id": ObjectId(cv_request.template_id)})
    
    # 2. Save CV data
    cv_doc = {
        "user_id": current_user["id"],
        "template_id": cv_request.template_id,
        "cv_data": cv_request.cv_data.dict(),  # Convert Pydantic to dict
        "cv_name": cv_request.cv_name
    }
    cvs_collection.insert_one(cv_doc)
    
    return {"cv_id": cv_id}
```

**PDF Generation:**
```python
@router.get("/{cv_id}/pdf")
async def download_cv_pdf(cv_id, current_user):
    # 1. Get CV from database
    cv = cvs_collection.find_one({"_id": ObjectId(cv_id)})
    
    # 2. Generate PDF
    pdf_bytes = generate_cv_pdf(cv["cv_data"], template)
    
    # 3. Return as file download
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="resume.pdf"'}
    )
```

---

## 🎨 Frontend Architecture

### Project Structure
```
CVision-Frontend/
├── src/
│   ├── main.jsx              # Entry point
│   ├── App.jsx               # Main app component + routing
│   ├── context/
│   │   └── AuthContext.jsx   # Global auth state
│   ├── components/
│   │   ├── Navbar.jsx        # Navigation bar
│   │   ├── Hero.jsx          # Landing page hero
│   │   └── ProtectedRoute.jsx # Auth guard
│   ├── pages/
│   │   ├── Landing.jsx       # Homepage
│   │   ├── Login.jsx         # Login page
│   │   ├── Signup.jsx        # Signup page
│   │   ├── Dashboard.jsx     # User dashboard
│   │   ├── AnalyzeCV.jsx     # Resume analysis
│   │   ├── TemplateSelection.jsx  # Choose CV template
│   │   └── CVBuilder.jsx      # Build CV form
│   └── styles/
│       └── global.css         # Global styles
```

---

## 📁 Frontend Files Explained

### 1. `src/main.jsx` - Entry Point

**What it does:**
- Renders React app to DOM
- Wraps app in React.StrictMode

**Code:**
```jsx
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

---

### 2. `src/App.jsx` - Main App Component

**What it does:**
- Sets up React Router
- Wraps app in AuthProvider
- Defines all routes
- Protects routes that need authentication

**Key Code:**
```jsx
<AuthProvider>  {/* Provides auth state to all components */}
  <Router>
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      
      {/* Protected routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
    </Routes>
  </Router>
</AuthProvider>
```

**ProtectedRoute:**
- Checks if user is logged in
- If not → redirects to `/login`
- If yes → shows the component

---

### 3. `src/context/AuthContext.jsx` - Authentication State

**What it does:**
- Manages user authentication state globally
- Provides login, signup, logout functions
- Stores JWT token in localStorage
- Verifies token on app load

**Key Concepts:**

**Context Provider:**
```jsx
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem("token"));
  
  // Functions available to all components
  const value = {
    user,
    token,
    login,
    signup,
    logout,
    isAuthenticated: !!user
  };
  
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
```

**Login Function:**
```jsx
const login = async (email, password) => {
  // 1. Send request to backend
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  
  // 2. Get token from response
  const data = await response.json();
  
  // 3. Save token to localStorage
  localStorage.setItem("token", data.access_token);
  
  // 4. Update state
  setToken(data.access_token);
  setUser(data.user);
};
```

**useAuth Hook:**
```jsx
export function useAuth() {
  const context = useContext(AuthContext);
  return context;  // Returns { user, token, login, signup, logout, isAuthenticated }
}
```

**How to use in components:**
```jsx
function MyComponent() {
  const { user, isAuthenticated, login } = useAuth();
  
  if (!isAuthenticated) {
    return <div>Please login</div>;
  }
  
  return <div>Welcome {user.full_name}!</div>;
}
```

---

### 4. `src/components/Navbar.jsx` - Navigation

**What it does:**
- Shows navigation links
- Shows user avatar when logged in
- Shows login/signup when not logged in
- Handles authentication checks

**Key Features:**
- User initials in circle (extracted from full_name)
- "Analyze CV" and "Build CV" check authentication
- If not logged in → redirect to login
- If logged in → navigate to page

---

### 5. `src/pages/AnalyzeCV.jsx` - Resume Analysis Page

**What it does:**
- Multi-step form (Upload → Job Description → Analyzing → Results)
- Uploads resume file
- Sends to backend for analysis
- Displays results beautifully

**Flow:**
1. **Step 1**: User uploads PDF/DOCX
2. **Step 2**: User enters job description
3. **Step 3**: Shows loading animation while AI analyzes
4. **Step 4**: Shows results (fit score, strengths, weaknesses, etc.)

**File Upload:**
```jsx
const handleUpload = async () => {
  const formData = new FormData();
  formData.append("file", resumeFile);
  
  const response = await fetch(`${API_URL}/api/analysis/upload`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`  // Include JWT token!
    },
    body: formData
  });
  
  const data = await response.json();
  setResumeId(data.resume_id);
};
```

---

## 🔗 How Everything Connects

### Complete Flow: User Login

1. **User clicks "Login"** → Frontend: `Login.jsx`
2. **User enters email/password** → Form submission
3. **Frontend calls** → `AuthContext.login(email, password)`
4. **HTTP Request** → `POST http://localhost:8000/api/auth/login`
5. **Backend receives** → `app/routers/auth.py` → `login()` function
6. **Backend checks** → MongoDB `users` collection
7. **Backend verifies** → Password hash matches
8. **Backend creates** → JWT token
9. **Backend returns** → `{ access_token: "...", user: {...} }`
10. **Frontend receives** → Saves token to localStorage
11. **Frontend updates** → AuthContext state
12. **User is logged in** → Can access protected routes

### Complete Flow: Resume Analysis

1. **User uploads file** → `AnalyzeCV.jsx` → FormData
2. **Frontend sends** → `POST /api/analysis/upload` with file
3. **Backend receives** → `app/routers/analysis.py` → `upload_resume()`
4. **Backend extracts** → `app/services/resume_parser.py` → Text from PDF/DOCX
5. **Backend saves** → MongoDB `resumes` collection
6. **User enters job description** → Frontend form
7. **User clicks "Analyze"** → Frontend sends resume_id + job description
8. **Backend receives** → `POST /api/analysis/analyze`
9. **Backend calls AI** → `app/services/ai_service.py` → OpenAI API
10. **AI analyzes** → Returns fit score, strengths, weaknesses
11. **Backend saves** → MongoDB `analyses` collection
12. **Backend returns** → Analysis results
13. **Frontend displays** → Beautiful results page

---

## 🎓 Key Concepts Explained

### 1. RESTful API
- **GET** - Retrieve data (e.g., get user info)
- **POST** - Create data (e.g., create user, upload file)
- **PUT** - Update data (e.g., update CV)
- **DELETE** - Delete data (e.g., delete CV)

### 2. JWT Tokens
- **What**: Encoded string containing user info
- **Format**: `header.payload.signature`
- **Contains**: User ID, email, expiration
- **Stored**: In localStorage (frontend)
- **Sent**: In `Authorization: Bearer <token>` header

### 3. CORS (Cross-Origin Resource Sharing)
- **Problem**: Browser blocks requests between different origins
- **Solution**: Backend sends CORS headers allowing frontend
- **Why needed**: Frontend (localhost:5173) → Backend (localhost:8000)

### 4. Protected Routes
- **Frontend**: `ProtectedRoute` component checks `isAuthenticated`
- **Backend**: `Depends(get_current_user)` verifies JWT token
- **If not authenticated**: Redirect to login

### 5. State Management
- **Context API**: Global state (auth, user)
- **useState**: Component-level state (form inputs, loading)
- **localStorage**: Persistent storage (JWT token)

### 6. Async/Await
- **Why**: API calls take time (network delay)
- **How**: `async` function + `await` fetch
- **Example**:
```jsx
const login = async (email, password) => {
  const response = await fetch(...);  // Wait for response
  const data = await response.json();  // Wait for JSON parsing
  return data;
};
```

---

## 🛠️ Step-by-Step Development Process

### Phase 1: Setup
1. ✅ Created FastAPI backend structure
2. ✅ Set up MongoDB connection
3. ✅ Created React frontend with Vite
4. ✅ Installed all dependencies

### Phase 2: Authentication
1. ✅ Created user models (signup, login)
2. ✅ Implemented password hashing (bcrypt)
3. ✅ Implemented JWT token creation
4. ✅ Created auth routes (signup, login, me)
5. ✅ Built login/signup pages
6. ✅ Created AuthContext for global state
7. ✅ Added protected routes

### Phase 3: CV Templates
1. ✅ Created template models
2. ✅ Built template API routes
3. ✅ Seeded default templates
4. ✅ Built template selection page
5. ✅ Built CV builder interface

### Phase 4: Resume Analysis
1. ✅ Created file upload endpoint
2. ✅ Built resume parser (PDF/DOCX)
3. ✅ Integrated OpenAI API
4. ✅ Created analysis routes
5. ✅ Built analysis UI (multi-step form)
6. ✅ Built results display page

### Phase 5: Polish
1. ✅ Enhanced dashboard design
2. ✅ Fixed CORS issues
3. ✅ Added user avatar in navbar
4. ✅ Fixed authentication redirects
5. ✅ Added timeout handling

---

## 🔑 Important Files Summary

### Backend Must-Know Files:
1. **`main.py`** - Start here! Entry point, CORS config
2. **`app/database.py`** - Database connection
3. **`app/auth.py`** - Password hashing, JWT tokens
4. **`app/routers/auth.py`** - Login/signup logic
5. **`app/routers/analysis.py`** - Resume analysis logic
6. **`app/services/ai_service.py`** - OpenAI integration

### Frontend Must-Know Files:
1. **`src/App.jsx`** - Routing, protected routes
2. **`src/context/AuthContext.jsx`** - Authentication state
3. **`src/components/Navbar.jsx`** - Navigation, auth checks
4. **`src/pages/AnalyzeCV.jsx`** - Analysis flow
5. **`src/pages/Dashboard.jsx`** - User dashboard

---

## 💡 Tips for Understanding

1. **Start with the flow**: Follow one complete feature (e.g., login) from frontend to backend
2. **Read error messages**: They tell you exactly what's wrong
3. **Use browser DevTools**: Network tab shows all API calls
4. **Use Swagger UI**: `http://localhost:8000/docs` - Test API directly
5. **Check console logs**: Frontend errors show in browser console

---

## 🚀 Next Steps to Learn

1. **Add more features**: Email verification, password reset
2. **Improve AI prompts**: Better analysis results
3. **Add more templates**: Different CV designs
4. **Add resume optimization**: AI-powered resume improvement
5. **Add user profiles**: Profile pictures, preferences

---

This is your complete guide! Study each file, understand the flow, and you'll master the project! 🎓





