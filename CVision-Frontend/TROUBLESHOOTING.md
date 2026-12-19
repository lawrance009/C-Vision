# Troubleshooting Login Issues

## If Login is Taking Forever / Hanging

### Quick Checks:

1. **Is the backend running?**
   - Open http://localhost:8000/docs in your browser
   - If it doesn't load, the backend is NOT running
   - Start it: `cd CVision-Backend && python main.py`

2. **Check browser console (F12)**
   - Look for errors in the Console tab
   - Check Network tab to see if the request is pending

3. **Check API URL**
   - Make sure frontend is trying to connect to: `http://localhost:8000`
   - Check `CVision-Frontend/src/context/AuthContext.jsx` line 10

### Common Issues:

**Issue: "Request timed out"**
- Backend server is not running
- Backend is running on a different port
- Firewall blocking connection

**Issue: "Failed to fetch" or "NetworkError"**
- Backend server is not running
- CORS issue (should be fixed, but check if backend restarted)
- Wrong API URL

**Issue: Login button stays "Logging in..." forever**
- Backend not responding
- Network timeout (now has 10 second timeout)
- Check browser console for errors

### Solutions:

1. **Restart Backend:**
   ```bash
   cd CVision-Backend
   python main.py
   ```
   Should see: `INFO:     Uvicorn running on http://0.0.0.0:8000`

2. **Check MongoDB Connection:**
   ```bash
   cd CVision-Backend
   python test_db_connection.py
   ```
   Should show: `[SUCCESS] Connected to MongoDB`

3. **Clear Browser Cache:**
   - Press Ctrl+Shift+Delete
   - Clear cached files
   - Or use Incognito mode

4. **Check Network Tab:**
   - Open DevTools (F12)
   - Go to Network tab
   - Try to login
   - See if request to `/api/auth/login` is pending or failed

### Test Backend Directly:

Open Swagger UI: http://localhost:8000/docs
- Try the POST /api/auth/login endpoint
- If it works there but not in frontend, it's a frontend/network issue
- If it doesn't work there, it's a backend issue






