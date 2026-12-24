# CVision

**Paste a job description, upload your CV, and get an honest answer: do you fit this job, and what should you do next?**

CVision checks your CV against each requirement in a job description, with evidence quoted from your CV. Then it either:

- **Optimizes your CV** for that job, using only skills you actually have (it never makes skills up), or
- **Tells you you're not qualified yet**, and gives you a learning plan for the missing skills.

It also includes a **CV builder** with templates and PDF export.

> 🚧 In active development. See [SPRINT_PLAN.md](SPRINT_PLAN.md) for the roadmap.

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | React 19, Vite, React Router, Framer Motion |
| Backend | Python, FastAPI, Uvicorn |
| Database | MongoDB (local or Atlas) |
| AI | OpenAI API |
| PDF | Headless Chromium via Playwright (generate), pypdf / python-docx (read) |

## Project layout

```
CVision-Backend/    FastAPI API — routers/ (endpoints), services/ (AI, PDF, parsing)
CVision-Frontend/   React app — pages/, components/, context/ (auth)
docs/decisions/     Architecture decision records (why things are the way they are)
SPRINT_PLAN.md      Roadmap
```

## Run it locally

**Requirements:** Python 3.10+, Node 20+, and a MongoDB database (local or a free Atlas cluster).

### 1. Backend

```powershell
cd CVision-Backend
pip install -r requirements.txt
copy .env.example .env    # then fill in the values (SECRET_KEY is required)
python -m playwright install chromium  # first run only: the browser that prints PDFs
python main.py
```

The API runs at http://localhost:8000. Interactive docs are at http://localhost:8000/docs.

### 2. Frontend

```powershell
cd CVision-Frontend
npm install
npm run dev
```

The app runs at http://localhost:5173. To point it at a different backend, set `VITE_API_URL`.

## Put it online

Follow [docs/DEPLOY.md](docs/DEPLOY.md).

## Security notes

- `.env` holds your secrets and is git-ignored. Never commit it.
- The backend won't start without a strong `SECRET_KEY` (at least 32 random characters).
