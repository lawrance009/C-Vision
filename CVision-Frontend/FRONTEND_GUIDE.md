# 🎨 Frontend Architecture - Complete Guide

## 📁 Project Structure

```
CVision-Frontend/
├── src/
│   ├── main.jsx                    # Entry point
│   ├── App.jsx                      # Main app + routing
│   ├── context/
│   │   └── AuthContext.jsx          # Global auth state
│   ├── components/
│   │   ├── Navbar.jsx               # Navigation
│   │   ├── Hero.jsx                 # Landing hero
│   │   ├── ProtectedRoute.jsx        # Auth guard
│   │   └── ...                      # Other components
│   ├── pages/
│   │   ├── Landing.jsx              # Homepage
│   │   ├── Login.jsx                # Login page
│   │   ├── Signup.jsx               # Signup page
│   │   ├── Dashboard.jsx            # User dashboard
│   │   ├── AnalyzeCV.jsx            # Resume analysis
│   │   ├── TemplateSelection.jsx    # Choose template
│   │   └── CVBuilder.jsx            # Build CV form
│   └── styles/
│       └── global.css               # Global styles
```

---

## 🔑 Crucial Frontend Files Explained

### 1. `src/main.jsx` - Entry Point

**What it does:**
- Renders React app to the DOM
- Wraps app in React.StrictMode (catches bugs)

**Code:**
```jsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/global.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

**How it works:**
1. Finds `<div id="root">` in `index.html`
2. Renders `<App />` component into it
3. React takes over from here!

---

### 2. `src/App.jsx` - Main Application

**What it does:**
- Sets up React Router (navigation)
- Wraps app in AuthProvider (global auth state)
- Defines all routes
- Protects routes that need authentication

**Key Code:**
```jsx
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";

export default function App() {
  return (
    <AuthProvider>  {/* Provides auth to all components */}
      <Router>       {/* Enables navigation */}
        <Routes>
          {/* Public routes */}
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
  );
}
```

**Key Concepts:**

**AuthProvider:**
- Wraps entire app
- Provides `user`, `token`, `login`, `logout` to all components
- Any component can use `useAuth()` hook

**Router:**
- Enables client-side routing (no page refresh!)
- Changes URL without reloading page
- Example: `/login` → `/dashboard` (smooth transition)

**ProtectedRoute:**
- Checks if user is logged in
- If not → redirects to `/login`
- If yes → shows the component

---

### 3. `src/context/AuthContext.jsx` - Authentication State

**What it does:**
- Manages user authentication globally
- Provides login, signup, logout functions
- Stores JWT token in localStorage
- Verifies token on app load

**Key Concepts:**

**React Context:**
- Global state management
- Avoids "prop drilling" (passing props through many components)
- Any component can access auth state

**Code Structure:**
```jsx
// 1. Create context
const AuthContext = createContext(null);

// 2. Create provider component
export function AuthProvider({ children }) {
  // State
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem("token"));
  
  // Functions
  const login = async (email, password) => {
    // Send request to backend
    const response = await fetch(`${API_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });
    
    const data = await response.json();
    
    // Save token
    localStorage.setItem("token", data.access_token);
    setToken(data.access_token);
    setUser(data.user);
  };
  
  // Value to provide
  const value = {
    user,
    token,
    login,
    signup,
    logout,
    isAuthenticated: !!user
  };
  
  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// 3. Create hook to use context
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
```

**How to Use in Components:**
```jsx
import { useAuth } from "../context/AuthContext";

function MyComponent() {
  const { user, isAuthenticated, login } = useAuth();
  
  if (!isAuthenticated) {
    return <div>Please login</div>;
  }
  
  return <div>Welcome {user.full_name}!</div>;
}
```

**localStorage:**
- Browser storage that persists after page refresh
- Used to store JWT token
- `localStorage.setItem("token", token)` - Save
- `localStorage.getItem("token")` - Read
- `localStorage.removeItem("token")` - Delete

**Token Verification on Load:**
```jsx
useEffect(() => {
  if (token) {
    verifyToken(token);  // Check if token is still valid
  }
}, []);
```

---

### 4. `src/components/ProtectedRoute.jsx` - Route Guard

**What it does:**
- Protects routes that require authentication
- Redirects to login if not authenticated

**Code:**
```jsx
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  
  if (loading) {
    return <div>Loading...</div>;  // Wait for auth check
  }
  
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;  // Redirect to login
  }
  
  return children;  // Show protected component
}
```

**How it works:**
1. Checks `isAuthenticated` from AuthContext
2. If loading → show loading spinner
3. If not authenticated → redirect to `/login`
4. If authenticated → render the protected component

**Usage:**
```jsx
<Route
  path="/dashboard"
  element={
    <ProtectedRoute>
      <Dashboard />
    </ProtectedRoute>
  }
/>
```

---

### 5. `src/components/Navbar.jsx` - Navigation

**What it does:**
- Shows navigation links
- Shows user avatar when logged in
- Shows login/signup when not logged in
- Handles authentication checks

**Key Features:**

**User Avatar:**
```jsx
{isAuthenticated ? (
  <div className="user-avatar-nav">
    {user?.full_name
      .split(" ")           // ["John", "Doe"]
      .map((n) => n[0])     // ["J", "D"]
      .join("")             // "JD"
      .toUpperCase()        // "JD"
      .slice(0, 2)}         // Max 2 letters
  </div>
) : (
  <button onClick={() => navigate("/login")}>Login</button>
)}
```

**Protected Links:**
```jsx
{navLinks.map((item) => (
  item.isLink ? (
    <a href={`#${item.target}`}>{item.label}</a>  // Regular link
  ) : (
    <button onClick={() => {
      if (item.requiresAuth && !isAuthenticated) {
        navigate("/login");  // Redirect if not logged in
      } else {
        navigate(item.target);  // Navigate to page
      }
    }}>
      {item.label}
    </button>
  )
))}
```

---

### 6. `src/pages/AnalyzeCV.jsx` - Resume Analysis

**What it does:**
- Multi-step form for resume analysis
- Uploads resume file
- Gets job description
- Shows analysis results

**State Management:**
```jsx
const [step, setStep] = useState(1);  // Current step (1-4)
const [resumeFile, setResumeFile] = useState(null);
const [resumeId, setResumeId] = useState(null);
const [jobDescription, setJobDescription] = useState({...});
const [analysisResult, setAnalysisResult] = useState(null);
```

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
    body: formData  // FormData for file upload
  });
  
  const data = await response.json();
  setResumeId(data.resume_id);
  setStep(2);  // Move to next step
};
```

**Key Points:**
- `FormData` is used for file uploads
- Must include `Authorization` header with token
- `await` waits for response before continuing
- Update state to move to next step

**Analysis Request:**
```jsx
const handleAnalyze = async () => {
  const formData = new FormData();
  formData.append("resume_id", resumeId);
  formData.append("job_description_text", jobDescription.description);
  
  const response = await fetch(`${API_URL}/api/analysis/analyze`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: formData
  });
  
  const data = await response.json();
  setAnalysisResult(data);
  setStep(4);  // Show results
};
```

---

### 7. `src/pages/Dashboard.jsx` - User Dashboard

**What it does:**
- Shows welcome message
- Displays statistics
- Quick action buttons
- Recent CVs list

**Fetching User Data:**
```jsx
useEffect(() => {
  if (token) {
    fetchUserCVs();  // Load user's CVs when component mounts
  }
}, [token]);

const fetchUserCVs = async () => {
  const response = await fetch(`${API_URL}/api/cv/`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
  
  const data = await response.json();
  setCvs(data);
};
```

**Key Points:**
- `useEffect` runs when component mounts
- Only fetch if token exists
- Include token in Authorization header
- Update state with fetched data

---

## 🎨 Styling System

### CSS Variables (Design System)

**Location:** `src/styles/global.css`

```css
:root {
  /* Colors */
  --color-bg-primary: #0a0f24;
  --color-text-primary: #ffffff;
  --color-accent-blue: #144ee3;
  --color-accent-cyan: #4cf2ff;
  
  /* Fonts */
  --font-ui: "Inter", sans-serif;
  --font-logo: "Sora", sans-serif;
}
```

**Why CSS Variables?**
- Consistent colors throughout app
- Easy to change theme
- Reusable values

**Usage:**
```css
.my-element {
  background: var(--color-bg-primary);
  color: var(--color-text-primary);
}
```

### Glassmorphism Effect

**What it is:**
- Frosted glass look
- Semi-transparent background
- Blur effect

**Code:**
```css
.glass-card {
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 20px;
}
```

---

## 🔄 Data Flow Examples

### Example 1: User Login

```
1. User enters email/password
   ↓
2. Login.jsx → handleSubmit()
   ↓
3. Calls AuthContext.login(email, password)
   ↓
4. AuthContext → fetch('/api/auth/login')
   ↓
5. Backend responds with token
   ↓
6. AuthContext saves token to localStorage
   ↓
7. AuthContext updates state (user, token)
   ↓
8. All components re-render with new auth state
   ↓
9. Navigate to /dashboard
```

### Example 2: Upload Resume

```
1. User selects file
   ↓
2. AnalyzeCV.jsx → handleFileChange()
   ↓
3. setResumeFile(file)
   ↓
4. User clicks "Continue"
   ↓
5. handleUpload() → FormData with file
   ↓
6. fetch('/api/analysis/upload', { body: formData })
   ↓
7. Backend processes file
   ↓
8. Backend returns { resume_id: "123" }
   ↓
9. setResumeId("123")
   ↓
10. setStep(2) → Show job description form
```

---

## 🎯 Key React Concepts

### 1. useState Hook

**What:** Manages component state

**Example:**
```jsx
const [count, setCount] = useState(0);

// Update state
setCount(count + 1);
```

**Why:**
- Triggers re-render when state changes
- Component updates automatically

### 2. useEffect Hook

**What:** Runs code after render

**Example:**
```jsx
useEffect(() => {
  // This runs after component renders
  fetchData();
}, [dependency]);  // Only run if dependency changes
```

**Common Uses:**
- Fetch data on mount
- Subscribe to events
- Cleanup on unmount

### 3. useNavigate Hook

**What:** Programmatic navigation

**Example:**
```jsx
const navigate = useNavigate();

navigate("/dashboard");  // Go to dashboard
navigate("/login", { replace: true });  // Replace history
```

### 4. Conditional Rendering

**Example:**
```jsx
{isAuthenticated ? (
  <Dashboard />
) : (
  <Login />
)}
```

### 5. Event Handlers

**Example:**
```jsx
const handleClick = () => {
  console.log("Clicked!");
};

<button onClick={handleClick}>Click me</button>
```

---

## 🚀 Best Practices

### 1. Error Handling
```jsx
try {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Failed");
  const data = await response.json();
} catch (error) {
  setError(error.message);
}
```

### 2. Loading States
```jsx
const [loading, setLoading] = useState(false);

const handleSubmit = async () => {
  setLoading(true);
  try {
    await doSomething();
  } finally {
    setLoading(false);
  }
};
```

### 3. Form Validation
```jsx
const handleSubmit = (e) => {
  e.preventDefault();
  if (!email || !password) {
    setError("Please fill all fields");
    return;
  }
  // Submit form
};
```

### 4. Clean Code
- Extract reusable functions
- Use meaningful variable names
- Add comments for complex logic
- Keep components small and focused

---

## 📚 Study Order

1. **Start**: `main.jsx` - How app starts
2. **Routing**: `App.jsx` - How navigation works
3. **State**: `AuthContext.jsx` - Global state management
4. **Components**: `Navbar.jsx` - Component structure
5. **Pages**: `Dashboard.jsx` - Page components
6. **Forms**: `AnalyzeCV.jsx` - Form handling

---

This is your frontend guide! Study these concepts and you'll master React! 🎓





