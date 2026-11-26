# Tawtheeq (توثيق) — NICU Expressed Breast Milk Safety & Verification Platform

Tawtheeq is a full-stack Neonatal Intensive Care Unit (NICU) clinical platform for **newborn registration**, **bilingual (English/Arabic) mother & infant charting**, **biometric reference enrollment**, **Expressed Breast Milk (EBM) inventory & QR bottle labeling**, **consumption/discard accounting**, and the **Two-Nurse Milk Verification Protocol**.

## Key Capabilities

- **Newborn & Mother Clinical Registry**: Bilingual (`name_en` / `name_ar`) infant records, MRN tracking, gestational age / CGA, birth weight, mother obstetric profile (`MotherInfo`), and scanned `MotherID`.
- **Biometric Enrollment**: Face photo, footprint, and retina print capture and storage per newborn.
- **EBM Inventory & Scannable QR Labels**: Bottle intake tracking, automatic scannable PNG QR code generation (`BottleQRCode`), printable bottle labels, feeding consumption logging (`EBMUse`), automatic discard calculation, and per-baby EBM analytics.
- **Two-Nurse Milk Verification Protocol**:
  - Nurse 1 initiates verification by infant + bottle QR (automatic mismatch detection if bottle belongs to another infant).
  - Live biometric & identity checks (`Face + QR`, `Footprint + QR`, `Retina + QR`, `Mother ID / Fingerprint`) persisted on the verification audit record.
  - Mother ID mismatch escalation (`Matched with Mother -> Reprint QR Required` vs. `Mismatch -> Safety Stop / Do Not Feed`).
  - Independent Nurse 2 counter-sign enforcing dual-nurse separation (`nurse_two != nurse_one`) and Admin nurse approval (`is_email_approved = True`).
- **Role-Based Access Control (RBAC)**:
  - `Admin`: Full clinical oversight, staff & nurse approval workflow, parent-to-infant assignment, and login audit logs.
  - `Nurse`: Clinical registry, EBM inventory, biometrics, and (once Admin-approved) two-nurse milk verification.
  - `Parent`: Strict read-only isolation scoped exclusively to their own linked infant(s).

## Architecture & Repository Layout

- **`backend/`**: Django 5.0 + Django REST Framework + SimpleJWT (with refresh rotation & blacklist) + `drf-spectacular` OpenAPI + PostgreSQL 16 (SQLite fallback locally) + Gunicorn + WhiteNoise (`backend/Dockerfile`, `backend/docker/entrypoint.sh`).
- **`frontend/`**: React 19 + TypeScript + Vite + Tailwind CSS v4 + React Router v7 + Lucide Icons, served via unprivileged Nginx reverse proxy (`frontend/Dockerfile`, `frontend/nginx.conf`).
- **Root Orchestration**: `docker-compose.yml`, `docker-compose.dev.yml`, `docker-compose.prod.yml`, `.env.example`, `.github/workflows/ci.yml`, and `docs/`.

## Quick Start (Docker Compose)

```bash
cp .env.example .env
# Optional: set FRONTEND_PORT=3010 if port 3000 is occupied
SEED_DEMO_DATA=true docker compose up -d --build
```

Open the clinical web portal at `http://localhost:3000` (or your configured `FRONTEND_PORT`) and Swagger API docs at `/api/docs/`.

## Documentation

- [Product Overview](docs/PRODUCT_OVERVIEW.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
- [Local Development Setup](docs/DEVELOPMENT_SETUP.md)
- [Production Deployment Guide](docs/PRODUCTION_DEPLOYMENT.md)
- [Final Implementation Report](docs/IMPLEMENTATION_REPORT.md)
