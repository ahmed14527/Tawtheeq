# Tawtheeq — System Architecture

## 1. Architectural Evolution (Before vs. After)

### Legacy Baseline (Discovered in Repository)
- **Backend**: Django 5.0.6 + DRF (`MENAHProjects`, `accounts`, `api`) with hardcoded `SECRET_KEY`, `DEBUG = True`, SQLite-only config, broken `corsheaders` setup, 126 bloated dependencies in `requirements.txt`, empty admin/tests, runtime crashes (`instance.baby.name` `AttributeError`, `variable_volume` `FieldError`, missing `MilkVerification` fields), case-mismatched permission classes (`'admin'` vs `'Admin'`), and unauthenticated clinical endpoints.
- **Frontend**: None present (an early Create React App prototype had been deleted from git history).
- **Infrastructure**: No Dockerfiles, no Compose stack, no health endpoints, no production WSGI configuration, no CI pipeline.

### Target Production Architecture

```mermaid
flowchart LR
    Browser["Clinical Web App (Browser)"] --> Nginx["Frontend Container (Nginx + React SPA)"]
    Nginx -->|Static SPA Assets| Browser
    Nginx -->|"/api/*, /admin/*, /media/*, /static/*, /health/, /ready/"| Backend["Backend Container (Gunicorn + Django DRF)"]
    Backend -->|ORM / Pooled Queries| DB[("PostgreSQL 16")]
    Backend -->|Read/Write Media| MediaVol[("Persistent Media Volume")]
```

## 2. Backend Architecture (`backend/` — `MENAHProjects`, `accounts`, `api`)

The Django backend is isolated under `backend/` (mirroring `frontend/`), keeping its existing modular Django app layout:

- **`MENAHProjects/`**:
  - `settings.py`: Environment-driven configuration (`DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `DATABASE_URL` with SQLite fallback for local dev, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, JWT lifetimes, WhiteNoise static storage, structured logging, security headers in production).
  - `urls.py`: Preserves all legacy top-level routes AND mounts health/readiness probes (`/health/`, `/ready/`) and OpenAPI docs (`/api/schema/`, `/api/docs/`).
- **`accounts/`**:
  - `CustomUser` (roles: `Admin`, `Nurse`, `Parent`; `is_email_approved`), `LoginHistory`.
  - JWT auth (`djangorestframework-simplejwt`) with custom token claims (`username`, `role`, `is_email_approved`), refresh rotation support, and automatic `LoginHistory` recording for both JWT and session logins.
  - Strict RBAC: Admin-only user management & nurse approval, self-only profile editing, no privilege escalation on public registration.
- **`api/`**:
  - Domain models (`Baby`, `BabyFacePhoto`, `BabyFootPrint`, `BabyRetinaPrint`, `MotherInfo`, `MotherID`, `BottleQRCode`, `EBMBottle`, `EBMUse`, `MilkVerification`).
  - `services.py`: Encapsulates clinical domain rules — safe upload path generation, QR code PNG generation, bottle volume accounting, and Two-Nurse verification state transitions.
  - `permissions.py`: Role-aware, authentication-safe DRF permission classes (`IsAdminUser`, `IsNurseUser`, `IsApprovedNurse`, `IsParentUser`, `IsAdminOrNurse`, `IsClinicalStaffOrParentReadOnly`).
  - Consistent DRF pagination, filtering (`django-filter`), search, ordering, and OpenAPI schema generation (`drf-spectacular`).

## 3. Database Schema & Relationships

```mermaid
erDiagram
    CustomUser ||--o{ LoginHistory : records
    CustomUser ||--o{ Baby : "parent (optional)"
    CustomUser ||--o{ MilkVerification : nurse_one
    CustomUser ||--o{ MilkVerification : nurse_two
    CustomUser ||--o{ EBMUse : recorded_by

    Baby ||--o| MotherInfo : has
    Baby ||--o| MotherID : has
    Baby ||--o{ BabyFacePhoto : has
    Baby ||--o{ BabyFootPrint : has
    Baby ||--o{ BabyRetinaPrint : has
    Baby ||--o{ EBMBottle : receives
    Baby ||--o{ BottleQRCode : labels
    Baby ||--o{ MilkVerification : undergoes

    EBMBottle ||--o{ EBMUse : consumed_by
    EBMBottle ||--o{ MilkVerification : verified_in
```

### Safe Schema Enhancements (Additive Migrations Only)
- Existing migrations (`accounts/0001`, `accounts/0002`, `api/0001`) remain untouched.
- `api/0002_modernize_clinical_models.py` adds:
  - `Baby.parent` (nullable FK to `CustomUser`), `created_at`, `updated_at`, and indexes on `mrn` and `date_of_birth`.
  - `EBMBottle.variable_volume` (Boolean, default `False`), `status` (`stored`/`in_use`/`consumed`/`discarded`), `expires_at`, `notes`, `created_at`.
  - `EBMUse.recorded_by` (nullable FK), `used_at`, `notes`.
  - `MilkVerification.match_with_mother` (Boolean), `reprint_required` (Boolean), `failure_reason`, `verified_at`, `notes`, and status/timestamp indexes.
  - `BottleQRCode.qr_code_image` remains an `ImageField` with automatic QR PNG generation on save when omitted.
- `accounts/0003_alter_loginhistory_options.py` adds default reverse-chronological ordering and index on `(user, login_time)`.

## 4. API Design & Backward Compatibility

All existing routes are preserved at root paths AND also exposed under `/api/v1/` (via Nginx `/api/` proxy rewriting or Django prefix mounting) so both existing API clients and containerized frontend deployments work seamlessly:

| Domain | Endpoints | Access Control |
| :--- | :--- | :--- |
| **Health** | `GET /health/`, `GET /ready/` | Public (no throttle) |
| **Auth** | `POST /register/`, `POST /login/`, `POST /token/refresh/`, `GET/PATCH /profile/`, `GET /login-history/` | Public for register/login/refresh; Authenticated for profile/history |
| **Admin Users** | `GET/POST/PATCH/DELETE /users/`, `GET /profiles/`, `GET /profiles/<id>/`, `POST /approve-reject-nurse-email/<nurse_id>/` | Admin (and Nurse read-only on `/profiles/<id>/`) |
| **Dashboard** | `GET /dashboard/summary/` | Authenticated (scoped by role) |
| **NICU Clinical** | `/babies/`, `/mother-info/`, `/mother-id/`, `/baby-face-photos/`, `/baby-foot-prints/`, `/baby-retina-prints/`, `/bottle-qr-codes/`, `/ebm-bottles/`, `/ebm-uses/`, `GET /babies/<id>/ebm-use-stats/` | Admin & Nurse (full clinical access); Parent (read-only for own linked baby) |
| **Milk Verification** | `GET /milk-verifications/`, `POST /start-verification/`, `POST /verify-face-qr/`, `POST /verify-footprint-qr/`, `POST /verify-retina-qr/`, `POST /verify-mother-id-fingerprint/`, `POST /verify-with-mother-id/`, `POST /nurse-two-verify/<id>/` | Approved Nurse (write/verify), Admin (audit read & override view), Parent (read-only for own baby) |
| **OpenAPI** | `GET /api/schema/`, `GET /api/docs/` | Authenticated or configurable |

## 5. Frontend Architecture (`frontend/`)

- **Stack**: React 19, TypeScript 5, Vite 6, Tailwind CSS 4, React Router 7, Lucide React, Vitest + React Testing Library.
- **Structure**:
  - `src/api/`: Typed fetch client with automatic JWT access-token attachment, transparent 401 refresh-token retry, multipart form-data upload support, and structured DRF error normalization.
  - `src/context/AuthContext.tsx`: Persistent session bootstrap, login/register/logout, role helpers, and profile refresh.
  - `src/components/`: Reusable clinical UI primitives (`AppLayout`, `StatusBadge`, `Modal`, `EmptyState`, `LoadingSpinner`, `ConfirmDialog`, `ProtectedRoute`).
  - `src/pages/`: `LoginPage`, `RegisterPage`, `DashboardPage`, `BabiesPage`, `BabyDetailPage`, `EBMInventoryPage`, `VerificationsPage`, `AdminUsersPage`, `ProfilePage`.
- **Serving**:
  - Local dev: Vite dev server proxies `/api`, `/media`, `/health` directly to Django (`http://localhost:8000`).
  - Production / Docker: Multi-stage build outputs static bundle served by Nginx, reverse-proxying API & media requests to the `backend:8000` container on the internal Docker network.

## 6. Security & Reliability Controls

- Strict environment-driven secrets (startup guard rejects insecure default key when `DJANGO_DEBUG=False`).
- RBAC enforcement on every endpoint with automated authorization test coverage.
- Dual-nurse separation (`nurse_two != nurse_one`) and approved-nurse enforcement (`is_email_approved=True`) at both view and service layers.
- File upload validation (allowed image MIME types/extensions, size limit, sanitized UUID filenames preventing path traversal).
- Scoped DRF throttling (`auth`: `20/minute`, `anon`: `60/minute`, `user`: `1000/hour`) to block brute force without interfering with active clinical sessions.
- Non-root containers, read-friendly structured logs, health/readiness endpoints, and graceful Gunicorn worker shutdown.
