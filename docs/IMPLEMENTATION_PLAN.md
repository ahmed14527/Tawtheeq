# Tawtheeq — Actionable Implementation Plan

This plan tracks the concrete reconstruction work required to transform the existing `d:\Tawtheeq` Django prototype into a complete, tested, Dockerized, production-ready NICU EBM verification platform.

## Stage 1: Backend Stabilization, Schema Modernization & Security Hardening
- [x] Audit existing codebase, git history, migrations, and SQLite baseline.
- [ ] Clean and pin `requirements.txt` to exact runtime dependencies (Django 5.0.x, DRF, SimpleJWT, django-filter, django-cors-headers, drf-spectacular, Pillow, qrcode, psycopg2-binary, dj-database-url, gunicorn, whitenoise, python-dotenv) plus `requirements-dev.txt` (ruff, pytest/coverage tools if needed).
- [ ] Harden `MENAHProjects/settings.py`:
  - Environment-based `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `DATABASE_URL` (PostgreSQL or SQLite).
  - Add `corsheaders` to `INSTALLED_APPS` and `CorsMiddleware` + `WhiteNoiseMiddleware` to `MIDDLEWARE`.
  - Configure `DEFAULT_PERMISSION_CLASSES`, `DEFAULT_PAGINATION_CLASS`, scoped throttling, JWT settings, media/static roots, and structured logging.
- [ ] Fix critical bugs in `api/models.py` and add migration `0002`:
  - Replace broken `baby.name` references with sanitized `baby.name_en` + UUID suffix in upload paths and `__str__`.
  - Add `Baby.parent`, timestamps, and indexes.
  - Add `EBMBottle.variable_volume`, `status`, `expires_at`, `notes`, `created_at`.
  - Add `EBMUse.recorded_by`, `used_at`, `notes` and non-negative volume validation.
  - Add `MilkVerification.match_with_mother`, `reprint_required`, `failure_reason`, `verified_at`, `notes` and indexes.
  - Add QR code auto-generation helper in `api/services.py` for `BottleQRCode`.
- [ ] Fix `api/permissions.py` (authentication checks, exact `'Admin'`/`'Nurse'`/`'Parent'` casing, `IsApprovedNurse`, `IsClinicalStaffOrParentReadOnly`).
- [ ] Harden `accounts/` views & serializers:
  - Block self-registration as `Admin`.
  - Record `LoginHistory` on JWT login and return user metadata alongside JWT tokens.
  - Fix overwritten `permission_classes` in `AllUserProfilesView` and `UserProfileDetailView`.
  - Restrict `UserViewSet` to `Admin` users and support filtering by role / approval status.
- [ ] Harden `api/` views & serializers:
  - Enforce RBAC and parent-scoped querysets across all clinical ViewSets and verification APIViews.
  - Fix `BabyEBMUseStatsAPIView` (`variable_volume` field + total discarded volume + available bottles).
  - Persist biometric check flags (`verify_face_with_qr`, `verify_footprint_with_qr`, `verify_retina_with_qr`, `verify_mother_id_or_fingerprint`) onto active `MilkVerification` records.
  - Enforce `nurse_two != nurse_one`, `is_email_approved=True`, and `bottle.baby == baby` safety checks in `NurseTwoVerifyView`.
  - Add `MilkVerificationViewSet` (read/filter), `EBMBottle` QR generation/reprint action, `DashboardSummaryView`, and `/health/` + `/ready/` endpoints.
  - Support both legacy root routes and `/api/v1/` prefix for clean reverse-proxy routing.
- [ ] Register all models cleanly in `accounts/admin.py` and `api/admin.py`.
- [ ] Create idempotent `seed_demo_data` management command for local development & demos.

## Stage 2: Backend Automated Test Suite
- [ ] Write comprehensive `accounts/tests.py` covering registration role restrictions, JWT login + `LoginHistory` creation, token refresh, profile update, Admin nurse approval/rejection, and RBAC denial for non-admins.
- [ ] Write comprehensive `api/tests.py` covering:
  - Baby, MotherInfo, MotherID, and biometric photo/footprint/retina CRUD & file uploads (verifying the `baby.name` crash is permanently resolved).
  - EBM bottle creation, auto QR generation, EBM usage & discard calculations, over-usage validation, and `BabyEBMUseStatsAPIView`.
  - Full Two-Nurse Milk Verification flow (happy path, same-nurse rejection, unapproved-nurse rejection, wrong-baby bottle mismatch, Mother ID match -> reprint required, Mother ID mismatch -> failed safety stop, biometric check persistence).
  - Parent role data isolation (can only read own linked baby; cannot write or read other babies).
  - Health and readiness endpoints.

## Stage 3: Complete Production Frontend (`frontend/`)
- [ ] Scaffold React + TypeScript + Vite + Tailwind CSS application in `frontend/`.
- [ ] Implement typed API client with JWT storage, automatic token refresh, multipart uploads, and friendly error formatting.
- [ ] Implement clinical layout shell with role-aware navigation, responsive mobile drawer, approval status banner for unapproved nurses, and bilingual EN/AR display support.
- [ ] Build all clinical screens:
  1. Login & Registration pages
  2. Role-Aware NICU Dashboard
  3. Babies Registry (search, filter, create/edit/delete)
  4. Detailed Baby Chart (Overview, Mother Info & ID scan, Biometric enrollment gallery/upload, EBM Bottles & printable QR labels, EBM Usage & stats, Verification trail)
  5. Hospital-wide EBM Inventory & QR Station
  6. Two-Nurse Milk Verification Station (Step 1 start, Biometric/QR checks, Mother-ID escalation & safety alert, Nurse 2 counter-sign queue, full audit log)
  7. Admin User & Nurse Approval Management (including linking Parents to Babies)
  8. User Profile & Login History
- [ ] Write frontend automated tests (Vitest + React Testing Library) covering auth flows, protected routes, form validation, verification workflow states, and API error/empty/loading states.
- [ ] Verify TypeScript typecheck (`tsc --noEmit`), lint, tests, and production bundle (`npm run build`).

## Stage 4: Dockerization, CI/CD & Production Delivery
- [ ] Create `.gitignore`, `.env.example`, root `.dockerignore`, and `frontend/.dockerignore`.
- [ ] Create multi-stage production `Dockerfile` (Django + Gunicorn, non-root user, entrypoint waiting for DB + migrations + `collectstatic`).
- [ ] Create multi-stage production `frontend/Dockerfile` (Node build + Nginx with SPA fallback, security headers, and `/api/` + `/media/` proxy).
- [ ] Create `docker-compose.yml`, `docker-compose.dev.yml`, and `docker-compose.prod.yml` with PostgreSQL 16, persistent volumes, internal networking, healthchecks, and configurable host ports.
- [ ] Add `.github/workflows/ci.yml` for automated backend/frontend/Docker CI checks.

## Stage 5: Full Verification & Handover
- [ ] Run backend tests, Django deployment checks, and migrations.
- [ ] Run frontend typecheck, tests, and production build.
- [ ] Build Docker images, start Compose stack, verify container healthchecks, and run end-to-end API + UI smoke tests against the live containers.
- [ ] Write final `docs/IMPLEMENTATION_REPORT.md` and update root `README.md`.
