#!/bin/sh
set -eu

echo "[tawtheeq-backend] Waiting for database readiness..."
python - <<'PY'
import os
import sys
import time
import django
from django.db import connections
from django.db.utils import OperationalError

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "MENAHProjects.settings")
django.setup()

max_attempts = int(os.environ.get("DB_WAIT_ATTEMPTS", "30"))
for attempt in range(1, max_attempts + 1):
    try:
        conn = connections["default"]
        conn.ensure_connection()
        print(f"[tawtheeq-backend] Database ready on attempt {attempt}.")
        sys.exit(0)
    except OperationalError as exc:
        print(f"[tawtheeq-backend] DB not ready ({attempt}/{max_attempts}): {exc}")
        time.sleep(2)

print("[tawtheeq-backend] Database did not become ready in time.", file=sys.stderr)
sys.exit(1)
PY

echo "[tawtheeq-backend] Running database migrations..."
python manage.py migrate --noinput

if [ "${RUN_COLLECTSTATIC:-true}" = "true" ]; then
  echo "[tawtheeq-backend] Collecting static files..."
  python manage.py collectstatic --noinput
fi

if [ "${SEED_DEMO_DATA:-false}" = "true" ]; then
  echo "[tawtheeq-backend] Seeding demo data..."
  python manage.py seed_demo_data
fi

echo "[tawtheeq-backend] Starting application server..."
exec "$@"
