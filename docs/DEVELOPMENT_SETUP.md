# Tawtheeq — Local Development Setup

## Prerequisites

- **Python**: 3.11+ (tested on Python 3.11.9)
- **Node.js**: 20+ and npm 10+ (tested on Node 24.15.0)
- **Docker Desktop / Docker Engine** with Docker Compose v2+ (recommended for full-stack PostgreSQL development)

## Option A: Run Locally Without Docker (SQLite + Vite Dev Server)

### 1. Configure Environment
Copy `.env.example` to `.env` (defaults work out of the box for local SQLite development):

```bash
cp .env.example .env
```

### 2. Backend Setup (Django)
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo_data
python manage.py runserver 0.0.0.0:8000
```

- Django API & Swagger UI: `http://localhost:8000/api/docs/`
- Django Admin: `http://localhost:8000/admin/`
- Health Probe: `http://localhost:8000/health/`

### 3. Frontend Setup (React + Vite)
In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

- Frontend App: `http://localhost:5173` (Vite automatically proxies `/api`, `/media`, and `/health` to `http://localhost:8000`).

## Option B: Run Full Stack with Docker Compose (PostgreSQL + Backend + Frontend)

```bash
cp .env.example .env
docker compose up --build
```

If ports `8000` or `3000` are already in use on your machine, override them via `.env` or environment variables:

```bash
FRONTEND_PORT=3010 BACKEND_PORT=8010 docker compose up --build
```

To seed demo data inside the running backend container:

```bash
docker compose exec backend python manage.py seed_demo_data
```

### Development Override (Hot Reload & Exposed PostgreSQL Port)
```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

## Demo Credentials (Created by `seed_demo_data`)

| Role | Username | Password | Status |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin_tawtheeq` | `TawtheeqAdmin!2026` | Approved / Staff / Superuser |
| **Nurse 1 (Approved)** | `nurse_sara` | `TawtheeqNurse!2026` | `is_email_approved = True` |
| **Nurse 2 (Approved)** | `nurse_omar` | `TawtheeqNurse!2026` | `is_email_approved = True` |
| **Nurse 3 (Pending)** | `nurse_layla` | `TawtheeqNurse!2026` | `is_email_approved = False` |
| **Parent** | `parent_mona` | `TawtheeqParent!2026` | Linked to Baby `MRN-2026-001` |

> **Security Note**: Demo credentials are only created when explicitly running `manage.py seed_demo_data`. Never run `seed_demo_data` in production.

## Running Automated Tests

### Backend
```bash
cd backend
python manage.py test --verbosity=2
```

### Frontend
```bash
cd frontend
npm run typecheck
npm test
npm run build
```
