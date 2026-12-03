#!/usr/bin/env bash
set -euo pipefail

python3 infrastructure/scripts/validate_env.py backend/.env
cd frontend && npm ci && npm run build && cd ..
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml exec -T backend alembic upgrade head
echo "Deployment complete."
