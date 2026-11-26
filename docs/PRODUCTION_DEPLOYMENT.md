# Tawtheeq — Production Deployment Guide

## 1. Required Services & Infrastructure

- **Application Host**: Linux server (or container orchestrator) running Docker Engine 24+ and Docker Compose v2+.
- **Database**: PostgreSQL 16 (included as the `db` service in `docker-compose.yml`, or an external managed PostgreSQL instance via `DATABASE_URL`).
- **Reverse Proxy / TLS Termination**: Place a TLS-terminating edge proxy (e.g., Caddy, Traefik, AWS ALB, or host Nginx with Let's Encrypt) in front of the `frontend` container so all clinical traffic uses HTTPS.
- **Persistent Storage**:
  - `postgres_data`: PostgreSQL database files (if using containerized PostgreSQL).
  - `media_data`: Uploaded clinical biometric images, mother ID scans, profile pictures, and generated bottle QR code images. (For multi-node scaling, configure S3-compatible object storage.)

## 2. Environment Configuration

Create a production `.env` file (never commit it to Git) based on `.env.example`:

```dotenv
DJANGO_DEBUG=False
DJANGO_SECRET_KEY=<generate-64-char-random-secret>
DJANGO_ALLOWED_HOSTS=tawtheeq.hospital.org,localhost,backend
CORS_ALLOWED_ORIGINS=https://tawtheeq.hospital.org
CSRF_TRUSTED_ORIGINS=https://tawtheeq.hospital.org
SECURE_SSL_REDIRECT=True
SESSION_COOKIE_SECURE=True
CSRF_COOKIE_SECURE=True
SECURE_HSTS_SECONDS=31536000

POSTGRES_DB=tawtheeq
POSTGRES_USER=tawtheeq_user
POSTGRES_PASSWORD=<strong-unique-db-password>
DATABASE_URL=postgres://tawtheeq_user:<strong-unique-db-password>@db:5432/tawtheeq

GUNICORN_WORKERS=3
GUNICORN_TIMEOUT=60
FRONTEND_PORT=8080
```

Generate a cryptographically secure `DJANGO_SECRET_KEY`:

```bash
python -c "import secrets; print(secrets.token_urlsafe(50))"
```

## 3. Production Build & Deployment Procedure

1. **Pull latest release and verify `.env`**:
   ```bash
   git pull origin main
   ```
2. **Build and start production stack**:
   ```bash
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
   ```
   On startup, the backend entrypoint automatically:
   - Waits for PostgreSQL readiness with retry/backoff.
   - Runs `python manage.py migrate --noinput`.
   - Runs `python manage.py collectstatic --noinput`.
   - Starts Gunicorn as a non-root user (`appuser`) with graceful signal handling.
3. **Create the initial Administrator account** (first deployment only):
   ```bash
   docker compose exec backend python manage.py createsuperuser
   ```
   Ensure the created user has `role='Admin'` and `is_email_approved=True` (via Django Admin or shell).

## 4. Database Migrations

- Migrations run automatically on container start via `backend/docker/entrypoint.sh`.
- To inspect pending migrations before applying:
  ```bash
  docker compose exec backend python manage.py showmigrations
  ```
- To run migrations manually during a controlled maintenance window:
  ```bash
  docker compose exec backend python manage.py migrate --noinput
  ```
- All schema migrations added in `accounts` and `api` are additive and reversible (`python manage.py migrate api 0001`).

## 5. Health Checks & Smoke Tests

| Probe | URL | Expected Response |
| :--- | :--- | :--- |
| Liveness | `GET /health/` | `200 OK` `{"status": "ok"}` |
| Readiness (DB check) | `GET /ready/` | `200 OK` `{"status": "ready", "database": "connected"}` |
| Frontend SPA | `GET /` | `200 OK` HTML containing Tawtheeq app |
| OpenAPI Schema | `GET /api/schema/` | `200 OK` OpenAPI 3 YAML/JSON |

Smoke test script after deployment:
```bash
curl -fsS http://localhost:${FRONTEND_PORT:-8080}/health/
curl -fsS http://localhost:${FRONTEND_PORT:-8080}/ready/
curl -fsS -I http://localhost:${FRONTEND_PORT:-8080}/
```

## 6. Backup & Recovery

### PostgreSQL Backup
```bash
mkdir -p backups
docker compose exec -T db pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" | gzip > "backups/tawtheeq_$(date +%Y%m%d_%H%M%S).sql.gz"
```

### Media Volume Backup (Biometrics, Mother IDs, QR Codes)
```bash
docker run --rm -v tawtheeq_media_data:/data -v "$(pwd)/backups:/backup" alpine \
  tar czf "/backup/media_$(date +%Y%m%d_%H%M%S).tar.gz" -C /data .
```

### Restore Procedure
```bash
# 1. Stop backend to prevent concurrent writes
docker compose stop backend

# 2. Restore PostgreSQL dump
gunzip -c backups/tawtheeq_YYYYMMDD_HHMMSS.sql.gz | docker compose exec -T db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"

# 3. Restore media files if required
docker run --rm -v tawtheeq_media_data:/data -v "$(pwd)/backups:/backup" alpine \
  sh -c "rm -rf /data/* && tar xzf /backup/media_YYYYMMDD_HHMMSS.tar.gz -C /data"

# 4. Restart backend and verify readiness
docker compose start backend
curl -fsS http://localhost:${FRONTEND_PORT:-8080}/ready/
```

## 7. Rollback Procedure

1. Check out the previous known-good Git tag/commit:
   ```bash
   git checkout <previous-tag>
   ```
2. If the rolled-back release included a schema migration, revert it **before** starting the older container image:
   ```bash
   docker compose exec backend python manage.py migrate <app> <previous_migration_number>
   ```
3. Rebuild and restart the containers:
   ```bash
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
   ```
4. Re-run health checks (`/health/` and `/ready/`).

## 8. Operational Notes & Compliance

- Clinical biometric photos and mother ID scans are sensitive health/identity records (PHI/PII). Restrict host filesystem access to the `media_data` volume, encrypt backups at rest, and rotate `DJANGO_SECRET_KEY` and database credentials according to hospital security policy.
- Monitor container logs (`docker compose logs -f backend frontend`) for `403`, `429`, and `5xx` anomalies and verification failures (`status='failed'`).
