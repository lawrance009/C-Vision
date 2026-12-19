# Test CV Builder System

## ✅ Step 1: Seed Templates

Run this command to add default templates:
```bash
python seed_templates.py
```

You should see:
```
✅ Successfully seeded 5 templates!
```

## ✅ Step 2: Test Backend API

### Test Templates Endpoint

1. Open Swagger UI: http://localhost:8000/docs
2. Find **GET /api/templates/**
3. Click "Try it out" → "Execute"
4. You should see 5 templates returned!

### Test CV Builder Endpoint

1. First, login to get a token:
   - **POST /api/auth/login**
   - Use your test account
   - Copy the `access_token`

2. Create a CV:
   - **POST /api/cv/**
   - Click "Authorize" and paste your token
   - Use this example body:
   ```json
   {
     "template_id": "YOUR_TEMPLATE_ID_HERE",
     "cv_name": "My First CV",
     "cv_data": {
       "personal_info": {
         "full_name": "John Doe",
         "email": "john@example.com",
         "phone": "+1 234 567 8900"
       },
       "summary": "Experienced software engineer...",
       "experience": [
         {
           "job_title": "Software Engineer",
           "company": "Tech Corp",
           "start_date": "2020",
           "end_date": "Present",
           "description": "Developed web applications..."
         }
       ],
       "education": [
         {
           "degree": "BS Computer Science",
           "institution": "University",
           "graduation_date": "2020"
         }
       ],
       "skills": ["Python", "JavaScript", "React"]
     }
   }
   ```

3. Get your CVs:
   - **GET /api/cv/**
   - Should return all your saved CVs

4. Download PDF:
   - **GET /api/cv/{cv_id}/pdf**
   - Should download a PDF file!

## ✅ Step 3: Test Frontend

1. Start frontend:
   ```bash
   cd CVision-Frontend
   npm run dev
   ```

2. Login to your account

3. Click "Build a CV" → Should see template selection page

4. Select a template → Should open CV builder

5. Fill in your information

6. Click "Save CV" → Should save successfully!

## 🎉 Success Checklist

- [ ] Templates seeded (5 templates)
- [ ] GET /api/templates/ returns templates
- [ ] Can create CV via API
- [ ] Can get CVs via API
- [ ] Can download PDF
- [ ] Frontend shows templates
- [ ] Can build CV in frontend
- [ ] Can save CV from frontend

