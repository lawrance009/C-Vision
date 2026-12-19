# CVision Backend Testing Guide

## 🚀 How to Test Your Backend

### Step 1: Start the Server

Open a terminal in the `CVision-Backend` directory and run:

```bash
python main.py
```

You should see:
```
INFO:     Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C to quit)
INFO:     Started reloader process
INFO:     Started server process
INFO:     Waiting for application startup.
✅ Connected to MongoDB: cvision_db
INFO:     Application startup complete.
```

### Step 2: Test the API

You have **3 ways** to test the backend:

---

## Method 1: Interactive API Documentation (Easiest! ⭐)

Once the server is running, open your browser and go to:

**Swagger UI (Interactive):**
```
http://localhost:8000/docs
```

This gives you a beautiful, interactive interface where you can:
- See all available endpoints
- Test each endpoint directly in the browser
- See request/response examples
- Try authentication

**ReDoc (Documentation):**
```
http://localhost:8000/redoc
```

---

## Method 2: Run the Test Script

I've created a test script for you. In a **new terminal** (keep the server running), run:

```bash
cd CVision-Backend
python test_api.py
```

This will automatically test:
- ✅ Health check endpoints
- ✅ User signup
- ✅ User login
- ✅ Protected routes (get current user)

---

## Method 3: Manual Testing with curl/Postman

### Test Health Check:
```bash
curl http://localhost:8000/
```

### Test Signup:
```bash
curl -X POST http://localhost:8000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com", "password": "test123", "full_name": "Test User"}'
```

### Test Login:
```bash
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com", "password": "test123"}'
```

### Test Protected Route (Get Current User):
```bash
# First, get a token from login, then:
curl http://localhost:8000/api/auth/me \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

---

## 📋 Available Endpoints

### Public Endpoints:
- `GET /` - Health check
- `GET /api/health` - Detailed health check
- `POST /api/auth/signup` - Create new user account
- `POST /api/auth/login` - Login user

### Protected Endpoints (Require Authentication):
- `GET /api/auth/me` - Get current user information

---

## 🔑 How Authentication Works

1. **Signup** → Creates account, returns JWT token
2. **Login** → Returns JWT token
3. **Use Token** → Include in header: `Authorization: Bearer YOUR_TOKEN`

---

## 🐛 Troubleshooting

**Server won't start?**
- Check if port 8000 is already in use
- Make sure MongoDB is connected (run `python test_db_connection.py`)
- Check your `.env` file has all required variables

**Can't connect to API?**
- Make sure the server is running (`python main.py`)
- Check the server is on `http://localhost:8000`
- Try accessing `http://localhost:8000/docs` in browser

**Authentication errors?**
- Make sure you're including the token in the Authorization header
- Check token hasn't expired (30 days by default)
- Verify user exists in database

---

## 🎯 Next Steps

Once you've tested the backend:
1. ✅ Test signup/login
2. ✅ Verify protected routes work
3. 🚀 Start building the frontend integration
4. 🚀 Add resume upload functionality
5. 🚀 Add AI analysis features

