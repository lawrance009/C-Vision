# Quick Test Guide - Swagger UI

## ✅ Your Server is Running!

Now let's test the authentication system:

### Step 1: Test Signup (Create Account)

1. In Swagger UI, find **POST /api/auth/signup**
2. Click on it to expand
3. Click **"Try it out"** button
4. Fill in the request body:
```json
{
  "email": "test@example.com",
  "password": "test123456",
  "full_name": "Test User"
}
```
5. Click **"Execute"**
6. You should see:
   - Status: 201 Created
   - Response with `access_token` and `user` info
   - **Copy the `access_token`** - you'll need it!

### Step 2: Test Login

1. Find **POST /api/auth/login**
2. Click **"Try it out"**
3. Use the same credentials:
```json
{
  "email": "test@example.com",
  "password": "test123456"
}
```
4. Click **"Execute"**
5. You should get a new `access_token`

### Step 3: Test Protected Route (Get Current User)

1. Find **GET /api/auth/me**
2. Click **"Try it out"**
3. Click the **"Authorize"** button at the top right
4. Paste your `access_token` in the "Value" field
5. Click **"Authorize"** then **"Close"**
6. Now click **"Execute"** on the GET /api/auth/me endpoint
7. You should see your user information!

---

## 🎉 Success Checklist

- [ ] Server running on http://localhost:8000
- [ ] Swagger UI accessible at http://localhost:8000/docs
- [ ] Signup endpoint works (creates user)
- [ ] Login endpoint works (returns token)
- [ ] Protected route works (with token)

---

## 🚀 Next Steps

Once authentication is working:
1. ✅ Backend API is ready
2. 🚀 Test frontend connection
3. 🚀 Build CV Templates system
4. 🚀 Build Resume Upload feature
5. 🚀 Build AI Analysis feature

